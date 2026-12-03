import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { PrismaPg } from '@prisma/adapter-pg';
import request from 'supertest';
import { JwtAuthGuard } from '../src/auth/jwt-auth.guard.js';
import { OptionalJwtAuthGuard } from '../src/auth/optional-jwt-auth.guard.js';
import { CatalogController } from '../src/catalog/catalog.controller.js';
import { CatalogService } from '../src/catalog/catalog.service.js';
import { DatabaseService } from '../src/database/database.service.js';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { GroupBuyingController } from '../src/group-buying/group-buying.controller.js';
import { GroupBuyingService } from '../src/group-buying/group-buying.service.js';

describe('Muro de privacidad y reservas con PostgreSQL', () => {
  const secret = 'integration-test-secret';
  const sku = `TEST-${randomUUID()}`;
  let prisma: PrismaClient;
  let app: INestApplication;
  let jwt: JwtService;
  let productId: number | undefined;
  let lotId: number | undefined;

  beforeAll(async () => {
    const url = process.env.TEST_DATABASE_URL;
    if (!url) {
      throw new Error(
        'Configura TEST_DATABASE_URL con una base de datos exclusiva para pruebas.',
      );
    }

    prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString: url }),
    });
    const module = await Test.createTestingModule({
      imports: [JwtModule.register({ secret })],
      controllers: [CatalogController, GroupBuyingController],
      providers: [
        CatalogService,
        GroupBuyingService,
        OptionalJwtAuthGuard,
        JwtAuthGuard,
        { provide: DatabaseService, useValue: prisma },
      ],
    }).compile();
    app = module.createNestApplication();
    await app.init();
    jwt = module.get(JwtService);

    const product = await prisma.product.create({
      data: {
        sku,
        name: 'Producto de prueba',
        brand: 'Marca de prueba',
        technicalSpecs: { material: 'acero' },
        moq: 1,
        stockQuantity: 100,
        priceTiers: {
          create: [
            {
              buyerLevel: 'NIVEL_2_MINORISTA',
              minQuantity: 1,
              unitPrice: '30.00',
            },
            {
              buyerLevel: 'NIVEL_1_MAYORISTA',
              minQuantity: 1,
              unitPrice: '20.00',
            },
            {
              buyerLevel: 'NIVEL_0_FABRICANTE',
              minQuantity: 1,
              unitPrice: '10.00',
            },
          ],
        },
      },
    });
    productId = product.id;
    const lot = await prisma.groupBuyLot.create({
      data: { productId, totalQuantity: 10, availableQuantity: 10 },
    });
    lotId = lot.id;
  });

  afterAll(async () => {
    try {
      if (lotId !== undefined) {
        await prisma.reservation.deleteMany({ where: { lotId } });
        await prisma.groupBuyLot.delete({ where: { id: lotId } });
      }
      if (productId !== undefined) {
        await prisma.product.delete({ where: { id: productId } });
      }
    } finally {
      await app?.close();
      await prisma?.$disconnect();
    }
  });

  it('el invitado solo ve datos públicos y no puede filtrar precios', async () => {
    const response = await request(app.getHttpServer())
      .get('/catalog/products')
      .query({ search: sku })
      .expect(200);

    expect(response.body).toEqual([
      {
        sku,
        name: 'Producto de prueba',
        brand: 'Marca de prueba',
        technicalSpecs: { material: 'acero' },
      },
    ]);
    await request(app.getHttpServer())
      .get('/catalog/products')
      .query({ search: sku, minPrice: '1' })
      .expect(403);
  });

  it.each([
    ['NIVEL_2_MINORISTA', '30.00'],
    ['NIVEL_1_MAYORISTA', '20.00'],
    ['NIVEL_0_FABRICANTE', '10.00'],
  ])('el comprador %s solo ve sus precios', async (role, unitPrice) => {
    const token = await jwt.signAsync({ sub: 'buyer-test', role });
    const response = await request(app.getHttpServer())
      .get('/catalog/products')
      .query({ search: sku })
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body).toEqual([
      {
        id: productId,
        sku,
        name: 'Producto de prueba',
        brand: 'Marca de prueba',
        technicalSpecs: { material: 'acero' },
        moq: 1,
        priceTiers: [{ minQuantity: 1, maxQuantity: null, unitPrice }],
      },
    ]);
  });

  it('el filtro de precio no descubre precios de otro nivel', async () => {
    const token = await jwt.signAsync({
      sub: 'buyer-test',
      role: 'NIVEL_1_MAYORISTA',
    });
    const response = await request(app.getHttpServer())
      .get('/catalog/products')
      .query({ search: sku, minPrice: '30', maxPrice: '30' })
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body).toEqual([]);
  });

  it('reservas simultáneas no superan la disponibilidad y revierten la fallida', async () => {
    if (lotId === undefined) throw new Error('No se creó el lote de prueba');
    const tokens = await Promise.all(
      ['buyer-one', 'buyer-two'].map((sub) =>
        jwt.signAsync({ sub, role: 'NIVEL_2_MINORISTA' }),
      ),
    );
    const responses = await Promise.all(
      tokens.map((token, index) =>
        request(app.getHttpServer())
          .post(`/group-buying/${lotId}/reserve`)
          .set('Authorization', `Bearer ${token}`)
          .set('Idempotency-Key', `integration-reservation-${index}`)
          .send({ quantity: 7 }),
      ),
    );

    expect(
      responses.map((response) => response.status).sort((a, b) => a - b),
    ).toEqual([201, 409]);
    const reservations = await prisma.reservation.findMany({
      where: { lotId },
    });
    const lot = await prisma.groupBuyLot.findUniqueOrThrow({
      where: { id: lotId },
    });
    expect(reservations).toHaveLength(1);
    expect(reservations[0].quantity).toBe(7);
    expect(lot.availableQuantity).toBe(3);
  });
});

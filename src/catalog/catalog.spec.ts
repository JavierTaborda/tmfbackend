import { INestApplication } from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { vi } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import { OptionalJwtAuthGuard } from '../auth/optional-jwt-auth.guard.js';
import { DatabaseService } from '../database/database.service.js';
import { CatalogController } from './catalog.controller.js';
import { CatalogService } from './catalog.service.js';

describe('GET /catalog/products', () => {
  let app: INestApplication;
  let jwt: JwtService;
  const findMany = vi.fn().mockResolvedValue([]);

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [JwtModule.register({ secret: 'test-secret' })],
      controllers: [CatalogController],
      providers: [
        CatalogService,
        OptionalJwtAuthGuard,
        { provide: DatabaseService, useValue: { product: { findMany } } },
      ],
    }).compile();
    app = module.createNestApplication();
    await app.init();
    jwt = module.get(JwtService);
  });

  beforeEach(() => findMany.mockReset().mockResolvedValue([]));
  afterAll(async () => app.close());

  it('selecciona solo campos públicos para invitados y rechaza filtros de precio', async () => {
    await request(app.getHttpServer())
      .get('/catalog/products?search=cemento')
      .expect(200);
    expect(findMany).toHaveBeenCalledWith({
      where: {
        isActive: true,
        OR: [
          { name: { contains: 'cemento', mode: 'insensitive' } },
          { sku: { contains: 'cemento', mode: 'insensitive' } },
          { brand: { contains: 'cemento', mode: 'insensitive' } },
        ],
      },
      select: { name: true, sku: true, brand: true, technicalSpecs: true },
      orderBy: { id: 'asc' },
      take: 20,
      skip: 0,
    });

    findMany.mockClear();
    await request(app.getHttpServer())
      .get('/catalog/products?minPrice=1')
      .expect(403);
    expect(findMany).not.toHaveBeenCalled();
  });

  it.each(['NIVEL_2_MINORISTA', 'NIVEL_1_MAYORISTA', 'NIVEL_0_FABRICANTE'])(
    'filtra tanto productos como precios por el nivel %s',
    async (role) => {
      const token = await jwt.signAsync({ sub: 'buyer-001', role });
      await request(app.getHttpServer())
        .get('/catalog/products?minPrice=1.20&maxPrice=9&page=2&limit=5')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(findMany).toHaveBeenCalledWith({
        where: {
          isActive: true,
          priceTiers: {
            some: {
              buyerLevel: role,
              unitPrice: { gte: '1.20', lte: '9' },
            },
          },
        },
        select: {
          name: true,
          sku: true,
          brand: true,
          technicalSpecs: true,
          id: true,
          moq: true,
          priceTiers: {
            where: { buyerLevel: role },
            select: { minQuantity: true, maxQuantity: true, unitPrice: true },
            orderBy: { minQuantity: 'asc' },
          },
        },
        orderBy: { id: 'asc' },
        take: 5,
        skip: 5,
      });
    },
  );

  it('escapa comodines y barras para mantener la búsqueda literal', async () => {
    await request(app.getHttpServer())
      .get('/catalog/products')
      .query({ search: '50%_\\!' })
      .expect(200);

    const query = findMany.mock.calls[0]?.[0];
    expect(query.where.OR).toEqual([
      { name: { contains: '50\\%\\_\\\\!', mode: 'insensitive' } },
      { sku: { contains: '50\\%\\_\\\\!', mode: 'insensitive' } },
      { brand: { contains: '50\\%\\_\\\\!', mode: 'insensitive' } },
    ]);
  });

  it.each([
    ['minPrice=0', { gte: '0' }],
    ['maxPrice=9', { lte: '9' }],
  ])('acepta un solo límite de precio: %s', async (filter, unitPrice) => {
    const role = 'NIVEL_2_MINORISTA';
    const token = await jwt.signAsync({ sub: 'buyer-001', role });
    await request(app.getHttpServer())
      .get(`/catalog/products?${filter}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(findMany.mock.calls[0]?.[0].where.priceTiers).toEqual({
      some: { buyerLevel: role, unitPrice },
    });
  });

  it('sin rango no exige precios y serializa los tramos con dos decimales', async () => {
    const product = {
      id: 1,
      name: 'Cemento',
      sku: 'CEM-01',
      brand: 'Marca',
      technicalSpecs: { weight: '50kg' },
      moq: 10,
    };
    findMany.mockResolvedValueOnce([
      {
        ...product,
        priceTiers: [
          {
            minQuantity: 10,
            maxQuantity: 99,
            unitPrice: new Prisma.Decimal('8.50'),
          },
          {
            minQuantity: 100,
            maxQuantity: null,
            unitPrice: new Prisma.Decimal('7'),
          },
        ],
      },
      { ...product, id: 2, priceTiers: [] },
    ]);
    const token = await jwt.signAsync({
      sub: 'buyer-001',
      role: 'NIVEL_2_MINORISTA',
    });
    const response = await request(app.getHttpServer())
      .get('/catalog/products')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(findMany.mock.calls[0]?.[0].where).toEqual({ isActive: true });
    expect(response.body).toEqual([
      {
        ...product,
        priceTiers: [
          { minQuantity: 10, maxQuantity: 99, unitPrice: '8.50' },
          { minQuantity: 100, maxQuantity: null, unitPrice: '7.00' },
        ],
      },
      { ...product, id: 2, priceTiers: [] },
    ]);
  });

  it('rechaza tokens inválidos y parámetros inválidos antes de consultar', async () => {
    await request(app.getHttpServer())
      .get('/catalog/products')
      .set('Authorization', 'Bearer invalid')
      .expect(401);
    await request(app.getHttpServer())
      .get('/catalog/products?limit=0')
      .expect(400);
    await request(app.getHttpServer())
      .get('/catalog/products?minPrice=&maxPrice=5')
      .expect(400);
    expect(findMany).not.toHaveBeenCalled();
  });

  it('documenta filtros y autenticación opcional en OpenAPI', () => {
    const config = new DocumentBuilder().addBearerAuth().build();
    const document = SwaggerModule.createDocument(app, config);
    const operation = document.paths['/catalog/products'].get;

    expect(operation).toBeDefined();
    expect(operation?.security).toEqual(
      expect.arrayContaining([{}, { bearer: [] }]),
    );
    expect(operation?.parameters).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'search', in: 'query' }),
        expect.objectContaining({ name: 'minPrice', in: 'query' }),
        expect.objectContaining({ name: 'maxPrice', in: 'query' }),
        expect.objectContaining({ name: 'page', in: 'query' }),
        expect.objectContaining({ name: 'limit', in: 'query' }),
      ]),
    );
  });
});

import type { INestApplication } from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { vi } from 'vitest';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { RequestWithUser } from '../auth/auth.types.js';
import { QuotesController } from './quotes.controller.js';
import { QuotesService } from './quotes.service.js';

describe('POST /quotes/calculate authentication', () => {
  let app: INestApplication;
  let jwt: JwtService;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [JwtModule.register({ secret: 'test-secret' })],
      controllers: [QuotesController],
      providers: [
        JwtAuthGuard,
        {
          provide: QuotesService,
          useValue: { CalculateQuotes: vi.fn().mockResolvedValue(undefined) },
        },
      ],
    }).compile();
    app = module.createNestApplication();
    await app.init();
    jwt = module.get(JwtService);
  });

  afterAll(async () => app.close());

  it.each([undefined, 'Basic invalid', 'Bearer ', 'Bearer invalid'])(
    'responde 401 para autorización ausente o inválida: %s',
    async (authorization) => {
      const call = request(app.getHttpServer()).post('/quotes/calculate');
      if (authorization !== undefined) {
        call.set('Authorization', authorization);
      }
      await call.send({}).expect(401);
    },
  );

  it('responde 401 para un JWT expirado', async () => {
    const token = await jwt.signAsync(
      { sub: 'buyer-001', role: 'NIVEL_1_MAYORISTA' },
      { expiresIn: -1 },
    );
    await request(app.getHttpServer())
      .post('/quotes/calculate')
      .set('Authorization', `Bearer ${token}`)
      .send({})
      .expect(401);
  });

  it('entrega al controlador el rol validado del JWT', async () => {
    const token = await jwt.signAsync({
      sub: 'buyer-001',
      role: 'NIVEL_1_MAYORISTA',
    });
    const guard = vi.spyOn(JwtAuthGuard.prototype, 'canActivate');
    try {
      await request(app.getHttpServer())
        .post('/quotes/calculate')
        .set('Authorization', `Bearer ${token}`)
        .send({})
        .expect(201);
      const context = guard.mock.calls[0][0];
      expect(context.switchToHttp().getRequest<RequestWithUser>().user).toEqual(
        {
          id: 'buyer-001',
          role: 'NIVEL_1_MAYORISTA',
        },
      );
    } finally {
      guard.mockRestore();
    }
  });

  it('declara Bearer en OpenAPI para que Swagger envíe el token', () => {
    const config = new DocumentBuilder().addBearerAuth().build();
    const document = SwaggerModule.createDocument(app, config);
    expect(document.paths['/quotes/calculate'].post?.security).toEqual([
      { bearer: [] },
    ]);
  });

  it('documenta el cuerpo, los importes y los errores de la cotización', () => {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().addBearerAuth().build(),
    );
    const operation = document.paths['/quotes/calculate'].post;

    expect(operation?.requestBody).toMatchObject({
      required: true,
      content: {
        'application/json': {
          schema: {
            required: ['items'],
            properties: {
              items: {
                minItems: 1,
                items: {
                  required: ['productId', 'quantity'],
                  properties: {
                    productId: { type: 'integer', minimum: 1 },
                    quantity: { type: 'integer', minimum: 1 },
                  },
                },
              },
            },
            example: { items: [{ productId: 1, quantity: 100 }] },
          },
        },
      },
    });
    expect(operation?.responses['201']).toMatchObject({
      content: {
        'application/json': {
          schema: {
            required: ['buyerLevel', 'currency', 'items', 'total'],
            properties: {
              total: { type: 'string' },
              items: {
                items: {
                  properties: {
                    unitPrice: { type: 'string' },
                    subtotal: { type: 'string' },
                    appliedTier: {
                      properties: { maxQuantity: { nullable: true } },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });
    expect(Object.keys(operation?.responses ?? {})).toEqual(
      expect.arrayContaining(['201', '400', '401', '403', '404']),
    );
  });
});

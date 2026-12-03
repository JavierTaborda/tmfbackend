import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { vi } from 'vitest';
import { DatabaseService } from '../database/database.service.js';
import { GroupBuyingModule } from './group-buying.module.js';
import { GroupBuyingService } from './group-buying.service.js';

describe('POST /group-buying/:lotId/reserve', () => {
  let app: INestApplication;
  const reserve = vi.fn();
  const secret = 'test-secret';

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [GroupBuyingModule],
    })
      .overrideProvider(DatabaseService)
      .useValue({})
      .overrideProvider(JwtService)
      .useValue(new JwtService({ secret }))
      .overrideProvider(GroupBuyingService)
      .useValue({ reserve })
      .compile();
    app = module.createNestApplication();
    await app.init();
  });

  beforeEach(() => reserve.mockReset());
  afterAll(async () => app.close());

  it('requiere autenticación antes de reservar', async () => {
    await request(app.getHttpServer())
      .post('/group-buying/1/reserve')
      .send({ quantity: 5 })
      .expect(401);
    expect(reserve).not.toHaveBeenCalled();
  });

  it('pasa lote, cantidad, comprador del JWT y clave al servicio', async () => {
    const token = await new JwtService({ secret }).signAsync({
      sub: 'buyer-001',
      role: 'NIVEL_2_MINORISTA',
    });
    const result = { message: 'Reserva realizada correctamente' };
    reserve.mockResolvedValue(result);
    const response = await request(app.getHttpServer())
      .post('/group-buying/12/reserve')
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', 'reservation-001')
      .send({ quantity: 5 })
      .expect(201);

    expect(reserve).toHaveBeenCalledWith(12, 5, 'buyer-001', 'reservation-001');
    expect(response.body).toEqual(result);
  });
});

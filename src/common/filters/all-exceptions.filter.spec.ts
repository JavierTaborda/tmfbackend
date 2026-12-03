import {
  BadRequestException,
  Controller,
  Get,
  HttpException,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { vi } from 'vitest';
import { AllExceptionsFilter } from './all-exceptions.filter.js';

@Controller('errors')
class ErrorsController {
  @Get('unauthorized')
  unauthorized() {
    throw new UnauthorizedException('Token required');
  }

  @Get('validation')
  validation() {
    throw new BadRequestException({
      message: ['productId no es válido', 'quantity no es válida'],
    });
  }

  @Get('unexpected')
  unexpected() {
    throw new Error('Detalle interno de la base de datos');
  }

  @Get('unavailable')
  unavailable() {
    throw new HttpException('Detalle interno del proveedor', 503);
  }
}

describe('AllExceptionsFilter', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [ErrorsController],
      providers: [{ provide: APP_FILTER, useClass: AllExceptionsFilter }],
    }).compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
  });

  afterAll(async () => app.close());

  it('conserva el estado HTTP y agrega fecha y URL de la solicitud', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/errors/unauthorized?source=test')
      .expect(401);

    expect(response.body).toEqual({
      statusCode: 401,
      message: 'Token required',
      timestamp: expect.any(String),
      path: '/api/errors/unauthorized?source=test',
    });
    expect(new Date(response.body.timestamp).toISOString()).toBe(
      response.body.timestamp,
    );
  });

  it('conserva la lista de mensajes de validación', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/errors/validation')
      .expect(400);

    expect(response.body.message).toEqual([
      'productId no es válido',
      'quantity no es válida',
    ]);
  });

  it.each([
    ['unexpected', 500, 'Detalle interno de la base de datos'],
    ['unavailable', 503, 'Detalle interno del proveedor'],
  ])(
    'oculta el detalle de %s y lo registra en logs',
    async (route, status, detail) => {
      const log = vi
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => {});
      try {
        const response = await request(app.getHttpServer())
          .get(`/api/errors/${route}`)
          .expect(status);

        expect(response.body).toEqual({
          statusCode: status,
          message: 'Internal server error',
          timestamp: expect.any(String),
          path: `/api/errors/${route}`,
        });
        expect(log).toHaveBeenCalledWith(expect.stringContaining(detail));
      } finally {
        log.mockRestore();
      }
    },
  );
});

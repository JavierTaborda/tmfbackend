import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { DatabaseService } from '../database/database.service.js';

@Injectable()
export class GroupBuyingService {
  constructor(
    private readonly database: DatabaseService,
  ) {}

  async reserve(
    lotId: number,
    quantity: number,
    buyerId: string,
    idempotencyKey: string,
  ) {
    //  Validar la cantidad
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw new BadRequestException(
        'La cantidad debe ser un número entero mayor que cero',
      );
    }

    //  Validar la clave de idempotencia
    if (
      !idempotencyKey ||
      idempotencyKey.length < 8 ||
      idempotencyKey.length > 128
    ) {
      throw new BadRequestException(
        'Debes enviar una Idempotency-Key válida',
      );
    }

    try {
      // Ejecutar todo dentro de una transacción para asegurar consistencia  race conditions
      return await this.database.$transaction(async (tx) => {
        // Comprobar que el lote exista
        const lot = await tx.groupBuyLot.findUnique({
          where: { id: lotId },
        });

        if (!lot) {
          throw new NotFoundException(
            'El lote de compra no existe',
          );
        }

        if (lot.status !== 'ACTIVE') {
          throw new ConflictException(
            'El lote no se encuentra activo',
          );
        }

        // Crear  la reserva.
    
        const reservation = await tx.reservation.create({
          data: {
            lotId,
            buyerId,
            quantity,
            idempotencyKey,
            status: 'CONFIRMED',
          },
        });

        // Descontar unidades.
        const updated = await tx.groupBuyLot.updateMany({
          where: {
            id: lotId,
            status: 'ACTIVE',
            availableQuantity: {
              gte: quantity,
            },
          },
          data: {
            availableQuantity: {
              decrement: quantity,
            },
          },
        });

        // Si no se actualiza no hay cantidades suficiente.
        if (updated.count === 0) {
          throw new ConflictException(
            'No hay suficientes unidades disponibles en este lote',
          );
        }

        // Consultar la disponibilidad después de reservar
        const updatedLot = await tx.groupBuyLot.findUnique({
          where: { id: lotId },
          select: {
            availableQuantity: true,
          },
        });

       
        return {
          message: 'Reserva realizada correctamente',
          reservation: {
            id: reservation.id,
            lotId: reservation.lotId,
            buyerId: reservation.buyerId,
            quantity: reservation.quantity,
            status: reservation.status,
          },
          availableQuantity: updatedLot!.availableQuantity,
        };
      });
    } catch (error: unknown) {
     
      const prismaError = error as { code?: string };

      if (prismaError.code === 'P2002') {
        const existingReservation =
          await this.database.reservation.findUnique({
            where: {
              buyerId_idempotencyKey: {
                buyerId,
                idempotencyKey,
              },
            },
          });

        if (!existingReservation) {
          throw error;
        }

        // La misma clave no puede representar otra operación
        if (
          existingReservation.lotId !== lotId ||
          existingReservation.quantity !== quantity
        ) {
          throw new ConflictException(
            'La Idempotency-Key ya fue utilizada con otros datos',
          );
        }

        const currentLot =
          await this.database.groupBuyLot.findUnique({
            where: { id: lotId },
            select: {
              availableQuantity: true,
            },
          });

        return {
          message: 'Esta reserva ya había sido procesada',
          reservation: {
            id: existingReservation.id,
            lotId: existingReservation.lotId,
            buyerId: existingReservation.buyerId,
            quantity: existingReservation.quantity,
            status: existingReservation.status,
          },
          availableQuantity: currentLot?.availableQuantity ?? null,
        };
      }

      throw error;
    }
  }
}
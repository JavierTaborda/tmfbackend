import {
  Controller,
  Post,
  UseGuards,
  Body,
  Req,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { CalculateQuotesDto } from './dtos/calculate-quotes.dto.js';
import { QuotesService } from './quotes.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { RequestWithUser } from '../auth/auth.types.js';
import { BUYER_ROLES } from '../auth/auth.types.js';

@ApiTags('Cotizaciones')
@Controller('quotes')
export class QuotesController {
  constructor(private readonly quotesService: QuotesService) {}

  @Post('calculate')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({
    summary: 'Calcular una cotización',
    description:
      'Calcula una proforma en USD con los precios del nivel obtenido del JWT y el tramo correspondiente a la cantidad. No crea una reserva ni descuenta stock.',
  })
  @ApiBody({
    required: true,
    schema: {
      type: 'object',
      required: ['items'],
      properties: {
        items: {
          type: 'array',
          minItems: 1,
          description: 'Productos a cotizar, sin repetir productId.',
          items: {
            type: 'object',
            required: ['productId', 'quantity'],
            properties: {
              productId: { type: 'integer', minimum: 1 },
              quantity: {
                type: 'integer',
                minimum: 1,
                description: 'Debe cumplir el pedido mínimo del producto.',
              },
            },
          },
        },
      },
      example: {
        items: [{ productId: 1, quantity: 100 }],
      },
    },
  })
  @ApiCreatedResponse({
    description: 'Cotización calculada con importes decimales como cadenas.',
    schema: {
      type: 'object',
      required: ['buyerLevel', 'currency', 'items', 'total'],
      properties: {
        buyerLevel: { type: 'string', enum: [...BUYER_ROLES] },
        currency: { type: 'string', enum: ['USD'] },
        items: {
          type: 'array',
          items: {
            type: 'object',
            required: [
              'productId',
              'sku',
              'productName',
              'quantity',
              'buyerLevel',
              'unitPrice',
              'subtotal',
              'appliedTier',
            ],
            properties: {
              productId: { type: 'integer', example: 1 },
              sku: { type: 'string', example: 'CEM-01' },
              productName: { type: 'string', example: 'Cemento' },
              quantity: { type: 'integer', example: 100 },
              buyerLevel: { type: 'string', enum: [...BUYER_ROLES] },
              unitPrice: { type: 'string', example: '8.50' },
              subtotal: { type: 'string', example: '850.00' },
              appliedTier: {
                type: 'object',
                required: ['minQuantity', 'maxQuantity'],
                properties: {
                  minQuantity: { type: 'integer', example: 100 },
                  maxQuantity: {
                    type: 'integer',
                    nullable: true,
                    example: null,
                    description: 'null indica que el tramo no tiene máximo.',
                  },
                },
              },
            },
          },
        },
        total: { type: 'string', example: '850.00' },
      },
    },
  })
  @ApiBadRequestResponse({
    description:
      'Identificadores o cantidades inválidos, productos repetidos, pedido inferior al mínimo o sin tramo de precio aplicable.',
  })
  @ApiUnauthorizedResponse({
    description: 'JWT ausente, inválido o expirado, o nivel no autorizado.',
  })
  @ApiForbiddenResponse({ description: 'La lista de items está vacía.' })
  @ApiNotFoundResponse({
    description: 'Uno o más productos no existen o están inactivos.',
  })
  async calculateQuote(
    @Req() request: RequestWithUser,
    @Body() body: CalculateQuotesDto,
  ) {
    if (!request.user) {
      throw new UnauthorizedException('Usuario no identificado');
    }

    if (body.items?.length === 0) throw new ForbiddenException('No hay items');

    const role = request.user.role;

    const quote = await this.quotesService.CalculateQuotes(body, role);
    return quote;
  }
}

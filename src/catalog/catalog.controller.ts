import {
  Controller,
  Get,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiSecurity,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { OptionalJwtAuthGuard } from '../auth/optional-jwt-auth.guard.js';
import type { RequestWithUser } from '../auth/auth.types.js';
import { parseCatalogQuery } from './dtos/catalog-query.dto.js';
import { CatalogService } from './catalog.service.js';

@ApiTags('Catálogo')
@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get('products')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({
    summary: 'Listar productos',
    description:
      'Sin token devuelve solo datos públicos. Con JWT devuelve los precios del nivel del comprador.',
  })
  @ApiSecurity({})
  @ApiBearerAuth()
  @ApiQuery({
    name: 'search',
    required: false,
    description: 'Búsqueda por nombre, SKU o marca.',
    type: String,
  })
  @ApiQuery({
    name: 'minPrice',
    required: false,
    description: 'Precio mínimo, exclusivo para compradores autenticados.',
    schema: { type: 'string', pattern: '^\\d{1,8}(\\.\\d{1,2})?$' },
  })
  @ApiQuery({
    name: 'maxPrice',
    required: false,
    description: 'Precio máximo, exclusivo para compradores autenticados.',
    schema: { type: 'string', pattern: '^\\d{1,8}(\\.\\d{1,2})?$' },
  })
  @ApiQuery({
    name: 'page',
    required: false,
    schema: { type: 'integer', minimum: 1, default: 1 },
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
  })
  @ApiOkResponse({
    description: 'Productos visibles para el rol autenticado o invitado.',
    schema: {
      type: 'array',
      items: {
        type: 'object',
        required: ['name', 'sku', 'brand', 'technicalSpecs'],
        properties: {
          name: { type: 'string' },
          sku: { type: 'string' },
          brand: { type: 'string' },
          technicalSpecs: { description: 'Especificaciones técnicas en JSON.' },
          id: { type: 'integer', description: 'Solo para compradores.' },
          moq: { type: 'integer', description: 'Solo para compradores.' },
          priceTiers: {
            type: 'array',
            description: 'Solo los precios del nivel del comprador.',
            items: {
              type: 'object',
              properties: {
                minQuantity: { type: 'integer' },
                maxQuantity: { type: 'integer', nullable: true },
                unitPrice: { type: 'string', example: '8.50' },
              },
            },
          },
        },
      },
    },
  })
  @ApiBadRequestResponse({ description: 'Parámetros inválidos.' })
  @ApiUnauthorizedResponse({ description: 'JWT inválido o expirado.' })
  @ApiForbiddenResponse({
    description: 'Los invitados no pueden filtrar por precio.',
  })
  listProducts(
    @Req() request: RequestWithUser,
    @Query() query: Record<string, unknown>,
  ) {
    if (!request.user) {
      throw new UnauthorizedException('Usuario no identificado');
    }
    return this.catalogService.listProducts(
      request.user.role,
      parseCatalogQuery(query),
    );
  }
}

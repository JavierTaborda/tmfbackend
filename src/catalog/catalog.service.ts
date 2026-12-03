import { ForbiddenException, Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import type { UserRole } from '../auth/auth.types.js';
import { DatabaseService } from '../database/database.service.js';
import type { CatalogQuery } from './dtos/catalog-query.dto.js';

@Injectable()
export class CatalogService {
  constructor(private readonly database: DatabaseService) {}

  async listProducts(role: UserRole, query: CatalogQuery) {
    const hasPriceFilter =
      query.minPrice !== undefined || query.maxPrice !== undefined;

    if (role === 'GUEST' && hasPriceFilter) {
      throw new ForbiddenException(
        'Inicia sesión para ver información adicional',
      );
    }

    const skip = (query.page - 1) * query.limit;
    //  valida los filtros que agregamos abajo.
    const where: Prisma.ProductWhereInput = { isActive: true };
    // satisfies valida la seleccion 
    const publicSelect = {
      name: true,
      sku: true,
      brand: true,
      technicalSpecs: true,
    } satisfies Prisma.ProductSelect;

    if (query.search) {
      // PostgreSQL interpreta %, _ y \ como caracteres de patrones LIKE.
      const search = query.search.replace(/[\\%_]/g, '\\$&');
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { sku: { contains: search, mode: 'insensitive' } },
        { brand: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (role === 'GUEST') {
      return this.database.product.findMany({
        where,
        select: publicSelect,
        orderBy: { id: 'asc' },
        take: query.limit,
        skip,
      });
    }

    if (hasPriceFilter) {
      where.priceTiers = {
        // Incluye el producto si AL MENOS UN tramo cumple nivel y rango a la vez.
        // Filtra productos; no recorta los tramos quve devolvemos en  select.
        some: {
          buyerLevel: role,
          unitPrice: {
            // Agrega solo los limites recibidos; gte/lte incluyen el valor limite.
            ...(query.minPrice !== undefined && { gte: query.minPrice }),
            ...(query.maxPrice !== undefined && { lte: query.maxPrice }),
          },
        },
      };
    }

    const products = await this.database.product.findMany({
      where,
      select: {
        ...publicSelect,
        id: true,
        moq: true,
        priceTiers: {
          // Devuelve TODOS los tramos de este nivel, incluso fuera del rango buscado.
          where: { buyerLevel: role },
          select: {
            minQuantity: true,
            maxQuantity: true,
            unitPrice: true,
          },
          orderBy: { minQuantity: 'asc' },
        },
      },
      orderBy: { id: 'asc' },
      take: query.limit,
      skip,
    });

    return products.map((product) => ({
      ...product,
      priceTiers: product.priceTiers.map((tier) => ({
        ...tier,
        // Decimal -> cadena con dos decimales, sin convertirlo a number.
        unitPrice: tier.unitPrice.toFixed(2),
      })),
    }));
  }
}

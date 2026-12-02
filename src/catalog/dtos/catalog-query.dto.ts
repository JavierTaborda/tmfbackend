import { BadRequestException } from '@nestjs/common';

export interface CatalogQuery {
  search?: string;
  minPrice?: string;
  maxPrice?: string;
  page: number;
  limit: number;
}

export function parseCatalogQuery(
  query: Record<string, unknown>,
): CatalogQuery {
  //limpia y valida texto y precios
  function text(name: string): string | undefined {
    const value = query[name];
    if (value === undefined) return undefined;
    if (typeof value !== 'string' || value.trim() === '') {
      throw new BadRequestException(`${name} no es válido`);
    }
    return value.trim();
  }
  //valida precios
  function price(name: string): string | undefined {
    const value = text(name);
    if (value !== undefined && !/^\d{1,8}(\.\d{1,2})?$/.test(value)) {
      throw new BadRequestException(`${name} no es un precio válido`);
    }
    return value;
  }
  //valida enteros positivos
  function positiveInteger(name: string, defaultValue: number): number {
    const value = text(name);
    if (value === undefined) return defaultValue;
    if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value))) {
      throw new BadRequestException(`${name} no es válido`);
    }
    return Number(value);
  }

  //Se reciben los parámetros de búsqueda y paginación
  const search = text('search');
  const minPrice = price('minPrice');
  const maxPrice = price('maxPrice');
  const page = positiveInteger('page', 1);
  const limit = positiveInteger('limit', 20);

  if (
    minPrice !== undefined &&
    maxPrice !== undefined &&
    Number(minPrice) > Number(maxPrice)
  ) {
    throw new BadRequestException('minPrice no puede ser mayor que maxPrice');
  }
  if (limit > 100 || (page - 1) * limit > 2147483647) {
    throw new BadRequestException('La paginación no es válida');
  }

  return { search, minPrice, maxPrice, page, limit };
}

import { BadRequestException, ForbiddenException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { isBuyerRole } from '../auth/auth.types.js';
import type { UserRole } from '../auth/auth.types.js';
import { DatabaseService } from '../database/database.service.js';
import { CalculateQuotesDto } from './dtos/calculate-quotes.dto.js';
@Injectable()
export class QuotesService {
   constructor(private readonly database: DatabaseService) {}

   async CalculateQuotes(calculateArray:CalculateQuotesDto, role: UserRole) {

    // Verificacion extra de rol aunque a esta en el JwtGUARD
    if (role === 'GUEST'){
        throw new UnauthorizedException(
        'Debes iniciar sesión para calcular una cotización',
      );
    }
    //Chequear que tiene acceso a cotizaciones
    if (!isBuyerRole(role)) {
      throw new UnauthorizedException('Nivel de comprador inválido');
    }
    
    for (const item of calculateArray.items) {
       if (
        !Number.isInteger(item.productId) ||
        item.productId <= 0 ||
        !Number.isInteger(item.quantity) ||
        item.quantity <= 0
      ) {
        throw new BadRequestException(
          'Cada producto debe tener un productId y quantity válidos',
        );
      }
    }
    const  productsIds=calculateArray.items.map((item)=>item.productId)

   if (new Set(productsIds).size !== productsIds.length) {
      throw new BadRequestException(
        'No puedes repetir un producto en la cotización',
      );
    }

   // 5. Consultar productos activos y solamente sus precios autorizados
    const products = await this.database.product.findMany({
      where: {
        id: { in: productsIds },
        isActive: true,
      },
      select: {
        id: true,
        sku: true,
        name: true,
        moq: true,
        priceTiers: {
          where: {
            buyerLevel: role
          },
          select: {
            minQuantity: true,
            maxQuantity: true,
            unitPrice: true,
          },
          orderBy: {
            minQuantity: 'asc',
          },
        },
      },
    });

     if (products.length !== productsIds.length) {
      throw new NotFoundException(
        'Uno o más productos no existen o están inactivos',
      );
    }
    
    const quoteItems = calculateArray.items.map((item) => {
      const product = products.find(
        (p) => p.id === item.productId,
      );

      if (!product) {
        throw new NotFoundException('Producto no encontrado');
      }

      // Validar el pedido mínimo
      if (item.quantity < product.moq) {
        throw new BadRequestException(
          `${product.name}: el pedido mínimo es ${product.moq} unidades`,
        );
      }

      // Buscar correspondiente a la cantidad
      const tier = product.priceTiers.find(  (price) =>item.quantity >= price.minQuantity && (price.maxQuantity === null ||item.quantity <= price.maxQuantity),
      );

      if (!tier) {
        throw new BadRequestException(
          `No existe un tramo de precio para ${product.name} con ${item.quantity} unidades`,
        );
      }

      // vitar errores de decimales
      const unitPriceCents = Math.round(
        Number(tier.unitPrice.toString()) * 100,
      );

      const subtotalCents = unitPriceCents * item.quantity;

      return {
        productId: product.id,
        sku: product.sku,
        productName: product.name,
        quantity: item.quantity,
        buyerLevel: role,
        unitPrice: (unitPriceCents / 100).toFixed(2),
        subtotal: (subtotalCents / 100).toFixed(2),
        appliedTier: {
          minQuantity: tier.minQuantity,
          maxQuantity: tier.maxQuantity,
        },
        subtotalCents,
      };
    });

    //  Sumar los subtotales
    const totalCents = quoteItems.reduce(
      (total, item) => total + item.subtotalCents,
      0,
    );

    // Devolver la proforma
    return {
      buyerLevel: role,
      currency: 'USD',
      items: quoteItems.map(({ subtotalCents, ...item }) => item),
      total: (totalCents / 100).toFixed(2),
    };
  }
}

import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import {
  BuyerLevel,
  LotStatus,
  PrismaClient,
} from '../generated/prisma/client.js';

import 'dotenv/config';


const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
});

const prisma = new PrismaClient({ adapter });

const buyerLevels = [
  'NIVEL_2_MINORISTA',
  'NIVEL_1_MAYORISTA',
  'NIVEL_0_FABRICANTE',
] as const;

const products = [
  {
    sku: 'CEM-001',
    name: 'Cemento gris Portland 42.5 kg',
    brand: 'FerreMax',
    moq: 10,
    stockQuantity: 1000,
    technicalSpecs: {
      presentation: 'Saco de 42.5 kg',
      material: 'Cemento Portland',
      color: 'Gris',
      use: 'Construccion general',
    },
    tiers: [
      { min: 10, max: 49, prices: ['8.50', '8.00', '7.50'] },
      { min: 50, max: null, prices: ['7.20', '6.90', '6.50'] },
    ],
  },
  {
    sku: 'CAB-001',
    name: 'Cabilla corrugada de 1/2 pulgada',
    brand: 'Aceros del Norte',
    moq: 20,
    stockQuantity: 2000,
    technicalSpecs: {
      diameter: '1/2 pulgada',
      material: 'Acero corrugado',
      presentation: 'Barra de 12 metros',
      use: 'Refuerzo estructural',
    },
    tiers: [
      { min: 20, max: 49, prices: ['7.80', '7.30', '6.90'] },
      { min: 50, max: null, prices: ['7.20', '6.80', '6.40'] },
    ],
  },
  {
    sku: 'BLO-001',
    name: 'Bloque de concreto de 15 cm',
    brand: 'Bloquera Central',
    moq: 50,
    stockQuantity: 5000,
    technicalSpecs: {
      width: '15 cm',
      material: 'Concreto',
      presentation: 'Unidad',
      use: 'Construccion de paredes',
    },
    tiers: [
      { min: 50, max: 99, prices: ['1.20', '1.05', '0.95'] },
      { min: 100, max: null, prices: ['1.00', '0.90', '0.82'] },
    ],
  },
  {
    sku: 'PIN-001',
    name: 'Pintura blanca acabado mate',
    brand: 'ColorPlus',
    moq: 6,
    stockQuantity: 500,
    technicalSpecs: {
      color: 'Blanco',
      finish: 'Mate',
      presentation: 'Galon',
      use: 'Interiores y exteriores',
    },
    tiers: [
      { min: 6, max: 49, prices: ['18.00', '16.50', '15.00'] },
      { min: 50, max: null, prices: ['16.00', '14.80', '13.50'] },
    ],
  },
  {
    sku: 'PVC-001',
    name: 'Tubo PVC de 4 pulgadas',
    brand: 'HidroPlast',
    moq: 10,
    stockQuantity: 800,
    technicalSpecs: {
      diameter: '4 pulgadas',
      material: 'PVC',
      presentation: 'Tubo de 6 metros',
      use: 'Instalaciones sanitarias',
    },
    tiers: [
      { min: 10, max: 49, prices: ['12.00', '11.00', '10.00'] },
      { min: 50, max: null, prices: ['10.80', '9.90', '9.00'] },
    ],
  },
] as const;

async function main() {
  console.log('Iniciando carga de productos TMF...');

  for (const item of products) {
    // 1. Crear el producto o actualizarlo si ya existe.
    const product = await prisma.product.upsert({
      where: { sku: item.sku },
      update: {
        name: item.name,
        brand: item.brand,
        moq: item.moq,
        stockQuantity: item.stockQuantity,
        technicalSpecs: item.technicalSpecs,
        isActive: true,
      },
      create: {
        sku: item.sku,
        name: item.name,
        brand: item.brand,
        moq: item.moq,
        stockQuantity: item.stockQuantity,
        technicalSpecs: item.technicalSpecs,
      },
    });

    console.log(`Producto registrado: ${product.sku}`);

    // 2. Crear o actualizar los precios de cada nivel y tramo.
    for (const tier of item.tiers) {
      for (const [index, buyerLevel] of buyerLevels.entries()) {
        await prisma.priceTier.upsert({
          where: {
            productId_buyerLevel_minQuantity: {
              productId: product.id,
              buyerLevel,
              minQuantity: tier.min,
            },
          },
          update: {
            maxQuantity: tier.max,
            unitPrice: tier.prices[index],
          },
          create: {
            productId: product.id,
            buyerLevel,
            minQuantity: tier.min,
            maxQuantity: tier.max,
            unitPrice: tier.prices[index],
          },
        });
      }
    }
  }

  // 3. Crear un lote activo para el cemento, si todavía no existe.
  const cement = await prisma.product.findUniqueOrThrow({
    where: { sku: 'CEM-001' },
  });

  const existingLot = await prisma.groupBuyLot.findFirst({
    where: {
      productId: cement.id,
      status: 'ACTIVE',
    },
  });

  if (!existingLot) {
    await prisma.groupBuyLot.create({
      data: {
        productId: cement.id,
        totalQuantity: 100,
        availableQuantity: 100,
        status: 'ACTIVE',
      },
    });

    console.log('Lote de compra grupal creado.');
  } else {
    console.log('El lote activo ya existe. No se duplicó.');
  }

  console.log('Seed TMF completado correctamente.');
}

main()
  .catch((error) => {
    console.error('Error ejecutando el seed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

/*
  Warnings:

  - A unique constraint covering the columns `[productId,buyerLevel,minQuantity]` on the table `PriceTier` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "PriceTier_productId_buyerLevel_minQuantity_key" ON "PriceTier"("productId", "buyerLevel", "minQuantity");

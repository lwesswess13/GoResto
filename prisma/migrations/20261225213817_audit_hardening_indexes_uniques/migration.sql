/*
  Warnings:

  - A unique constraint covering the columns `[restaurantId,userId]` on the table `customers` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[voucherCode]` on the table `point_transactions` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[restaurantId,pinCode]` on the table `restaurant_members` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[tradeRegisterNumber]` on the table `restaurants` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[taxIdentificationNumber]` on the table `restaurants` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[googlePlaceId]` on the table `restaurants` will be added. If there are existing duplicate values, this will fail.

*/
-- DropForeignKey
ALTER TABLE "daily_cash_registers" DROP CONSTRAINT "daily_cash_registers_restaurantId_fkey";

-- DropForeignKey
ALTER TABLE "stock_waste" DROP CONSTRAINT "stock_waste_restaurantId_fkey";

-- DropForeignKey
ALTER TABLE "table_orders" DROP CONSTRAINT "table_orders_restaurantId_fkey";

-- CreateIndex
CREATE INDEX "communes_wilayaCode_idx" ON "communes"("wilayaCode");

-- CreateIndex
CREATE INDEX "curated_list_items_restaurantId_idx" ON "curated_list_items"("restaurantId");

-- CreateIndex
CREATE UNIQUE INDEX "customers_restaurantId_userId_key" ON "customers"("restaurantId", "userId");

-- CreateIndex
CREATE INDEX "daily_cash_registers_closedByUserId_idx" ON "daily_cash_registers"("closedByUserId");

-- CreateIndex
CREATE INDEX "dining_areas_restaurantId_idx" ON "dining_areas"("restaurantId");

-- CreateIndex
CREATE INDEX "menu_item_ingredients_menuItemId_idx" ON "menu_item_ingredients"("menuItemId");

-- CreateIndex
CREATE INDEX "menu_item_ingredients_ingredientId_idx" ON "menu_item_ingredients"("ingredientId");

-- CreateIndex
CREATE INDEX "menu_item_modifier_groups_menuItemId_idx" ON "menu_item_modifier_groups"("menuItemId");

-- CreateIndex
CREATE INDEX "menu_item_modifier_groups_modifierGroupId_idx" ON "menu_item_modifier_groups"("modifierGroupId");

-- CreateIndex
CREATE INDEX "order_items_menuItemId_idx" ON "order_items"("menuItemId");

-- CreateIndex
CREATE UNIQUE INDEX "point_transactions_voucherCode_key" ON "point_transactions"("voucherCode");

-- CreateIndex
CREATE INDEX "point_transactions_orderId_idx" ON "point_transactions"("orderId");

-- CreateIndex
CREATE INDEX "reports_reporterId_idx" ON "reports"("reporterId");

-- CreateIndex
CREATE INDEX "reservation_tables_reservationId_idx" ON "reservation_tables"("reservationId");

-- CreateIndex
CREATE INDEX "reservations_userId_date_idx" ON "reservations"("userId", "date");

-- CreateIndex
CREATE INDEX "reservations_tableId_idx" ON "reservations"("tableId");

-- CreateIndex
CREATE INDEX "restaurant_closures_restaurantId_idx" ON "restaurant_closures"("restaurantId");

-- CreateIndex
CREATE UNIQUE INDEX "restaurant_members_restaurantId_pinCode_key" ON "restaurant_members"("restaurantId", "pinCode");

-- CreateIndex
CREATE INDEX "restaurant_photos_restaurantId_idx" ON "restaurant_photos"("restaurantId");

-- CreateIndex
CREATE UNIQUE INDEX "restaurants_tradeRegisterNumber_key" ON "restaurants"("tradeRegisterNumber");

-- CreateIndex
CREATE UNIQUE INDEX "restaurants_taxIdentificationNumber_key" ON "restaurants"("taxIdentificationNumber");

-- CreateIndex
CREATE UNIQUE INDEX "restaurants_googlePlaceId_key" ON "restaurants"("googlePlaceId");

-- CreateIndex
CREATE INDEX "restaurants_status_averageRating_idx" ON "restaurants"("status", "averageRating");

-- CreateIndex
CREATE INDEX "reviews_userId_idx" ON "reviews"("userId");

-- CreateIndex
CREATE INDEX "table_orders_reservationId_idx" ON "table_orders"("reservationId");

-- AddForeignKey
ALTER TABLE "stock_waste" ADD CONSTRAINT "stock_waste_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "table_orders" ADD CONSTRAINT "table_orders_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_cash_registers" ADD CONSTRAINT "daily_cash_registers_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

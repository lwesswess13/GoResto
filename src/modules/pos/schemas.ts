import { z } from "zod";

export const OrderTypeSchema = z.enum(["DINE_IN", "TAKEAWAY", "DELIVERY"]);

export const PrepStationSchema = z.enum([
  "HOT_KITCHEN",
  "COLD_KITCHEN",
  "BAR",
  "PASTRY",
  "GRILL",
]);

export const OrderItemStatusSchema = z.enum([
  "QUEUED",
  "COOKING",
  "READY",
  "SERVED",
]);

export const TableOrderStatusSchema = z.enum([
  "DRAFT",
  "SUBMITTED",
  "OPEN",
  "IN_PREPARATION",
  "READY",
  "READY_FOR_PICKUP",
  "SERVED",
  "COMPLETED",
  "BILL_PRINTED",
  "BILLED",
  "PAID",
  "REFUNDED",
  "CANCELLED",
]);

export const PaymentMethodSchema = z.enum([
  "CASH",
  "EDAHABIA_CIB",
  "QR_CODE",
  "LOYALTY_POINTS",
  "OTHER",
]);

export const TableLiveStatusSchema = z.enum([
  "FREE",
  "OCCUPIED",
  "RESERVED",
  "DIRTY_CLEANING",
]);

export const SelectedModifierSchema = z.object({
  optionId: z.string().uuid(),
  name: z.string().min(1),
  priceDeltaDZD: z.number().int().optional(),
});

export const OrderItemInputSchema = z.object({
  menuItemId: z.string().uuid(),
  quantity: z.number().int().min(1).max(100),
  variantId: z.string().uuid().optional().nullable(),
  modifiers: z.array(SelectedModifierSchema).optional().default([]),
  notes: z.string().max(250).optional().nullable(),
});

export const CreatePosOrderSchema = z.object({
  restaurantId: z.string().uuid(),
  orderType: OrderTypeSchema.default("DINE_IN"),
  tableId: z.string().uuid().optional().nullable(),
  reservationId: z.string().uuid().optional().nullable(),
  customerId: z.string().uuid().optional().nullable(),
  deliveryAddress: z.string().max(300).optional().nullable(),
  deliveryPhone: z.string().max(30).optional().nullable(),
  note: z.string().max(500).optional().nullable(),
  taxRateBps: z.number().int().min(0).max(3000).default(0),
  discountDZD: z.number().int().min(0).max(10_000_000).default(0),
  clientMutationId: z.string().max(120).optional(),
  items: z.array(OrderItemInputSchema).default([]),
});

export const AddItemsToOrderSchema = z.object({
  orderId: z.string().uuid(),
  items: z.array(OrderItemInputSchema).min(1),
  discountDZD: z.number().int().min(0).max(10_000_000).optional(),
  tipDZD: z.number().int().min(0).max(10_000_000).optional(),
  clientMutationId: z.string().max(120).optional(),
});

export const RegisterOrderPaymentSchema = z.object({
  orderId: z.string().uuid(),
  amountDZD: z.number().int().positive().max(10_000_000),
  tipDZD: z.number().int().min(0).max(10_000_000).default(0),
  cashReceivedDZD: z.number().int().min(0).max(10_000_000).optional(),
  changeGivenDZD: z.number().int().min(0).max(10_000_000).optional(),
  method: PaymentMethodSchema,
  clientMutationId: z.string().max(120).optional(),
});

export const RefundOrderSchema = z.object({
  orderId: z.string().uuid(),
  reason: z.string().min(3).max(300),
});

export type OrderItemInput = z.infer<typeof OrderItemInputSchema>;
export type CreatePosOrderInput = z.infer<typeof CreatePosOrderSchema>;
export type SelectedModifier = z.infer<typeof SelectedModifierSchema>;

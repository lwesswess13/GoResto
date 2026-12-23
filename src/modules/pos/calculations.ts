export interface OrderLineComputationInput {
  basePriceDZD: number;
  variantDeltaDZD: number;
  modifiersDeltaDZD: number;
  quantity: number;
}

export interface OrderTotalsInput {
  linesTotalDZD: number;
  discountDZD: number;
  taxRateBps: number; // 1900 = 19%
  tipDZD: number;
}

export interface OrderTotalsResult {
  subtotalDZD: number;
  discountDZD: number;
  taxAmountDZD: number;
  tipDZD: number;
  totalAmountDZD: number;
}

export function computeOrderLineUnitPriceDZD(
  basePriceDZD: number,
  variantDeltaDZD: number,
  modifiersDeltaDZD: number
): number {
  const safeBase = Math.max(0, Math.round(basePriceDZD));
  const safeVariant = Math.round(variantDeltaDZD);
  const safeModifiers = Math.round(modifiersDeltaDZD);
  return Math.max(0, safeBase + safeVariant + safeModifiers);
}

export function computeOrderTotals(input: OrderTotalsInput): OrderTotalsResult {
  const subtotalDZD = Math.max(0, Math.round(input.linesTotalDZD));
  const discountDZD = Math.min(
    subtotalDZD,
    Math.max(0, Math.round(input.discountDZD))
  );
  const taxableBase = Math.max(0, subtotalDZD - discountDZD);
  const taxRateBps = Math.max(0, Math.round(input.taxRateBps));
  const taxAmountDZD = Math.round((taxableBase * taxRateBps) / 10000);
  const tipDZD = Math.max(0, Math.round(input.tipDZD));
  const totalAmountDZD = taxableBase + taxAmountDZD + tipDZD;

  return {
    subtotalDZD,
    discountDZD,
    taxAmountDZD,
    tipDZD,
    totalAmountDZD,
  };
}

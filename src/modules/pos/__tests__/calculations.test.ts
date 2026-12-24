import test from "node:test";
import assert from "node:assert/strict";
import {
  computeOrderLineUnitPriceDZD,
  computeOrderTotals,
} from "../calculations";

test("computeOrderLineUnitPriceDZD adds base, variant, and modifiers", () => {
  assert.equal(computeOrderLineUnitPriceDZD(1200, 300, 150), 1650);
  assert.equal(computeOrderLineUnitPriceDZD(1200, -200, 0), 1000);
});

test("computeOrderLineUnitPriceDZD never returns negative price", () => {
  assert.equal(computeOrderLineUnitPriceDZD(100, -500, 0), 0);
  assert.equal(computeOrderLineUnitPriceDZD(-50, 0, 0), 0);
});

test("computeOrderTotals calculates discount, 19% TVA, and tip accurately", () => {
  const res = computeOrderTotals({
    linesTotalDZD: 5000,
    discountDZD: 500,
    taxRateBps: 1900, // 19% TVA
    tipDZD: 200,
  });

  // taxableBase = 4500, 19% of 4500 = 855, total = 4500 + 855 + 200 = 5555
  assert.equal(res.subtotalDZD, 5000);
  assert.equal(res.discountDZD, 500);
  assert.equal(res.taxAmountDZD, 855);
  assert.equal(res.tipDZD, 200);
  assert.equal(res.totalAmountDZD, 5555);
});

test("computeOrderTotals caps discount at subtotal", () => {
  const res = computeOrderTotals({
    linesTotalDZD: 1000,
    discountDZD: 2500,
    taxRateBps: 1900,
    tipDZD: 0,
  });

  assert.equal(res.discountDZD, 1000);
  assert.equal(res.taxAmountDZD, 0);
  assert.equal(res.totalAmountDZD, 0);
});

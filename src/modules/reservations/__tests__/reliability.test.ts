import test from "node:test";
import assert from "node:assert/strict";
import {
  computeCustomerReliabilityScore,
  computeSmartOverbookingRecommendation,
  isLateCancellation,
  resolveOverbookingMarginPercent,
} from "../reliability";

test("isLateCancellation detects cancellations < 2h before reservation time", () => {
  const resDate = new Date("2026-12-01T00:00:00");
  // Scheduled at 20:00, cancelled at 18:45 (1h15 before -> late)
  assert.equal(
    isLateCancellation({
      status: "CANCELLED_BY_CUSTOMER",
      date: resDate,
      time: "20:00",
      cancelledAt: new Date("2026-12-01T18:45:00"),
      updatedAt: new Date("2026-12-01T18:45:00"),
    }),
    true
  );

  // Scheduled at 20:00, cancelled at 16:00 (4h before -> early, not penalized)
  assert.equal(
    isLateCancellation({
      status: "CANCELLED_BY_CUSTOMER",
      date: resDate,
      time: "20:00",
      cancelledAt: new Date("2026-12-01T16:00:00"),
      updatedAt: new Date("2026-12-01T16:00:00"),
    }),
    false
  );
});

test("computeCustomerReliabilityScore classifies new, VIP green, amber, and red alert tiers", () => {
  // 1. New customer -> AMBER
  const newCustomer = computeCustomerReliabilityScore([]);
  assert.equal(newCustomer.tier, "AMBER");
  assert.equal(newCustomer.isNewCustomer, true);

  // 2. VIP / Assidu (100% honored) -> GREEN
  const baseDate = new Date("2026-11-15T00:00:00");
  const vip = computeCustomerReliabilityScore([
    { id: "1", status: "COMPLETED", date: baseDate, time: "20:00", cancelledAt: null, updatedAt: baseDate },
    { id: "2", status: "COMPLETED", date: baseDate, time: "20:30", cancelledAt: null, updatedAt: baseDate },
    { id: "3", status: "SEATED", date: baseDate, time: "21:00", cancelledAt: null, updatedAt: baseDate },
  ]);
  assert.equal(vip.tier, "GREEN");
  assert.equal(vip.score, 100);
  assert.equal(vip.honoredCount, 3);

  // 3. 1 late cancellation without no-show -> AMBER
  const oneLateCancel = computeCustomerReliabilityScore([
    { id: "1", status: "COMPLETED", date: baseDate, time: "20:00", cancelledAt: null, updatedAt: baseDate },
    {
      id: "2",
      status: "CANCELLED_BY_CUSTOMER",
      date: new Date("2026-11-20T00:00:00"),
      time: "20:00",
      cancelledAt: new Date("2026-11-20T19:15:00"),
      updatedAt: new Date("2026-11-20T19:15:00"),
    },
  ]);
  assert.equal(oneLateCancel.tier, "AMBER");
  assert.equal(oneLateCancel.lateCancelCount, 1);

  // 4. Past no-show -> RED_ALERT
  const risky = computeCustomerReliabilityScore([
    { id: "1", status: "COMPLETED", date: baseDate, time: "20:00", cancelledAt: null, updatedAt: baseDate },
    { id: "2", status: "NO_SHOW", date: baseDate, time: "20:00", cancelledAt: null, updatedAt: baseDate },
  ]);
  assert.equal(risky.tier, "RED_ALERT");
  assert.equal(risky.noShowCount, 1);
  assert.ok(risky.score <= 45);
});

test("resolveOverbookingMarginPercent maps no-show rates to +5%..+10% safely", () => {
  assert.equal(resolveOverbookingMarginPercent(1.5, 10), 0);
  assert.equal(resolveOverbookingMarginPercent(5.0, 10), 5);
  assert.equal(resolveOverbookingMarginPercent(10.0, 10), 8);
  assert.equal(resolveOverbookingMarginPercent(16.0, 10), 10);
  assert.equal(resolveOverbookingMarginPercent(16.0, 5), 5);
});

test("computeSmartOverbookingRecommendation identifies critical slots and recoverable DZD revenue", () => {
  const day = new Date("2026-11-20T00:00:00");
  const history = [
    { time: "20:00", status: "COMPLETED" as const, covers: 4, date: day, cancelledAt: null, updatedAt: day, billAmountDZD: 12000 },
    { time: "20:00", status: "COMPLETED" as const, covers: 2, date: day, cancelledAt: null, updatedAt: day, billAmountDZD: 6000 },
    { time: "20:00", status: "NO_SHOW" as const, covers: 4, date: day, cancelledAt: null, updatedAt: day, billAmountDZD: null },
    { time: "20:00", status: "NO_SHOW" as const, covers: 2, date: day, cancelledAt: null, updatedAt: day, billAmountDZD: null },
    { time: "12:30", status: "COMPLETED" as const, covers: 2, date: day, cancelledAt: null, updatedAt: day, billAmountDZD: 5000 },
    { time: "12:30", status: "COMPLETED" as const, covers: 2, date: day, cancelledAt: null, updatedAt: day, billAmountDZD: 5000 },
  ];

  const report = computeSmartOverbookingRecommendation({
    history,
    capacity: 40,
    maxAllowedPercent: 10,
  });

  assert.equal(report.totalEvaluatedBookings, 6);
  assert.equal(report.totalNoShows, 2);
  assert.ok(report.recommendedMarginPercent >= 5 && report.recommendedMarginPercent <= 10);
  assert.ok(report.extraCoversRecommended >= 2);
  assert.ok(report.estimatedRecoveredRevenueDZD > 0);
  assert.equal(report.criticalSlots.length, 1);
  assert.equal(report.criticalSlots[0]?.time, "20:00");
});

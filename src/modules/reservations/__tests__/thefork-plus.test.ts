import test from "node:test";
import assert from "node:assert/strict";
import {
  clampReliabilityScore,
  evaluateAutoConfirmRule,
  isWithinTwoHoursOfService,
} from "../guest-profile";
import {
  GOPOINTS_EARN_PROMO,
  GOPOINTS_EARN_STANDARD,
  GOPOINTS_TO_DZD_RATE,
} from "../../gopoints/constants";

test("clampReliabilityScore borne strictement le score entre 0 et 100", () => {
  assert.equal(clampReliabilityScore(105), 100);
  assert.equal(clampReliabilityScore(-15), 0);
  assert.equal(clampReliabilityScore(85.4), 85);
});

test("evaluateAutoConfirmRule force PENDING si score < 60 ou groupe >= 6", () => {
  const restaurant = {
    isAutoConfirm: true,
    manualConfirmRuleEnabled: true,
    manualConfirmScoreThreshold: 60,
    manualConfirmCoversThreshold: 6,
  };

  const ok = evaluateAutoConfirmRule(restaurant, 90, 4);
  assert.equal(ok.status, "CONFIRMED");
  assert.equal(ok.requiresManualConfirm, false);

  const lowScore = evaluateAutoConfirmRule(restaurant, 55, 2);
  assert.equal(lowScore.status, "PENDING");
  assert.equal(lowScore.requiresManualConfirm, true);

  const largeGroup = evaluateAutoConfirmRule(restaurant, 100, 6);
  assert.equal(largeGroup.status, "PENDING");
  assert.equal(largeGroup.requiresManualConfirm, true);
});

test("isWithinTwoHoursOfService détecte une annulation tardive (< 2h)", () => {
  const serviceDate = new Date("2026-12-20T00:00:00");
  const lateCancel = new Date("2026-12-20T18:30:00"); // 1h30 avant 20:00
  const earlyCancel = new Date("2026-12-20T16:00:00"); // 4h avant 20:00

  assert.equal(isWithinTwoHoursOfService(serviceDate, "20:00", lateCancel), true);
  assert.equal(isWithinTwoHoursOfService(serviceDate, "20:00", earlyCancel), false);
});

test("GoPoints constants ont des taux cohérents", () => {
  assert.equal(GOPOINTS_EARN_STANDARD, 100);
  assert.equal(GOPOINTS_EARN_PROMO, 200);
  assert.equal(GOPOINTS_TO_DZD_RATE, 2);
});

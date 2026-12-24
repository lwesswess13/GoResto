import test from "node:test";
import assert from "node:assert/strict";
import { analyzeMenu, computeDishCostDZD } from "../../analytics/food-cost";
import {
  selectReactivationCandidates,
  computeSegment,
  buildReactivationMessage,
} from "../reactivation";

test("computeDishCostDZD multiplies quantities by unit cost", () => {
  // 150 g de viande à 2 DA/g + 1 pain à 40 DA
  assert.equal(
    computeDishCostDZD([
      { quantityRequired: 150, costPerUnitDZD: 2 },
      { quantityRequired: 1, costPerUnitDZD: 40 },
    ]),
    340
  );
});

test("analyzeMenu classifies Star / Plowhorse / Puzzle / Dog", () => {
  const res = analyzeMenu([
    { id: "star", name: "Burger", priceDZD: 1200, recipe: [{ quantityRequired: 1, costPerUnitDZD: 300 }], soldQuantity: 100 },
    { id: "plow", name: "Pizza", priceDZD: 800, recipe: [{ quantityRequired: 1, costPerUnitDZD: 500 }], soldQuantity: 100 },
    { id: "puzzle", name: "Homard", priceDZD: 5000, recipe: [{ quantityRequired: 1, costPerUnitDZD: 2000 }], soldQuantity: 5 },
    { id: "dog", name: "Soupe", priceDZD: 400, recipe: [{ quantityRequired: 1, costPerUnitDZD: 300 }], soldQuantity: 3 },
    { id: "norecipe", name: "Café", priceDZD: 150, recipe: [], soldQuantity: 500 },
  ]);

  const byId = Object.fromEntries(res.dishes.map((d) => [d.id, d]));
  assert.equal(byId.star.classification, "STAR");
  assert.equal(byId.plow.classification, "PLOWHORSE");
  assert.equal(byId.puzzle.classification, "PUZZLE");
  assert.equal(byId.dog.classification, "DOG");
  assert.equal(byId.norecipe.classification, null);
  assert.equal(byId.star.foodCostPercent, 25);
});

test("computeSegment tiers customers", () => {
  assert.equal(computeSegment(6, 1000), "VIP");
  assert.equal(computeSegment(1, 25000), "VIP");
  assert.equal(computeSegment(3, 4000), "FIDELE");
  assert.equal(computeSegment(1, 2000), "OCCASIONNEL");
});

test("selectReactivationCandidates keeps valuable absent customers only", () => {
  const now = new Date("2026-11-28T12:00:00Z");
  const daysAgo = (n: number) => new Date(now.getTime() - n * 86400000);

  const res = selectReactivationCandidates(
    [
      { id: "vip", fullName: "Karim", phone: "0550000001", totalVisits: 8, totalSpentDZD: 40000, lastVisitAt: daysAgo(45) },
      { id: "recent", fullName: "Sara", phone: "0550000002", totalVisits: 8, totalSpentDZD: 40000, lastVisitAt: daysAgo(5) },
      { id: "oneshot", fullName: "Yacine", phone: "0550000003", totalVisits: 1, totalSpentDZD: 1500, lastVisitAt: daysAgo(60) },
      { id: "fidele", fullName: "Nadia", phone: "0550000004", totalVisits: 3, totalSpentDZD: 6000, lastVisitAt: daysAgo(35) },
      { id: "never", fullName: "Ali", phone: "0550000005", totalVisits: 0, totalSpentDZD: 0, lastVisitAt: null },
    ],
    { now }
  );

  assert.deepEqual(res.map((c) => c.id), ["vip", "fidele"]);
  assert.equal(res[0].segment, "VIP");
  assert.equal(res[0].daysSinceLastVisit, 45);
});

test("buildReactivationMessage includes promo code when provided", () => {
  const msg = buildReactivationMessage({
    firstName: "Karim",
    restaurantName: "El Bahia",
    promoCode: "RETOUR15",
    promoLabel: "-15%",
  });
  assert.ok(msg.includes("RETOUR15"));
  assert.ok(msg.includes("El Bahia"));
});

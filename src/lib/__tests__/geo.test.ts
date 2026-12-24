import test from "node:test";
import assert from "node:assert/strict";
import { calculateDistanceKm, formatDistanceLabel } from "../geo";

test("calculateDistanceKm returns ~0 for same coordinates", () => {
  assert.equal(calculateDistanceKm(36.7538, 3.0588, 36.7538, 3.0588), 0);
});

test("calculateDistanceKm computes Algiers to Blida around 35-45 km", () => {
  const dist = calculateDistanceKm(36.7538, 3.0588, 36.47, 2.8277);
  assert.ok(dist > 30 && dist < 50, `Expected 30-50km, got ${dist}`);
});

test("formatDistanceLabel formats meters under 1km and km above", () => {
  assert.equal(formatDistanceLabel(0.45), "450 m");
  assert.equal(formatDistanceLabel(2.34), "2.3 km");
});

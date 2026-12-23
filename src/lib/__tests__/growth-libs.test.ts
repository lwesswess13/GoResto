import test from "node:test";
import assert from "node:assert/strict";
import {
  computeSunsetLocalMinutes,
  computeMaghribLocalMinutes,
  minutesToHHmm,
  resolveCoordinates,
  isRamadan,
  WILAYA_COORDINATES,
} from "../prayer-times";
import { splitEqually, sumSelectedLines } from "../split-bill";
import { estimateWaitMinutes, formatTicketCode } from "../ticket";

test("sunset in Algiers around summer solstice is ~20:10 local", () => {
  const [lat, lng] = WILAYA_COORDINATES["16"];
  const sunset = computeSunsetLocalMinutes("2026-06-21", lat, lng)!;
  assert.ok(sunset >= 20 * 60 + 2 && sunset <= 20 * 60 + 18, minutesToHHmm(sunset));
});

test("sunset in Algiers around winter solstice is ~17:35 local (solar noon ~12:46)", () => {
  const [lat, lng] = WILAYA_COORDINATES["16"];
  const sunset = computeSunsetLocalMinutes("2026-12-21", lat, lng)!;
  assert.ok(sunset >= 17 * 60 + 28 && sunset <= 17 * 60 + 42, minutesToHHmm(sunset));
});

test("Oran (west) breaks fast later than Annaba (east)", () => {
  const [oLat, oLng] = WILAYA_COORDINATES["31"];
  const [aLat, aLng] = WILAYA_COORDINATES["23"];
  const oran = computeMaghribLocalMinutes("2027-02-20", oLat, oLng)!;
  const annaba = computeMaghribLocalMinutes("2027-02-20", aLat, aLng)!;
  assert.ok(oran - annaba > 25, `oran=${oran} annaba=${annaba}`);
});

test("resolveCoordinates prefers GPS, then wilaya, then Algiers", () => {
  assert.deepEqual(resolveCoordinates(35.1, -1.2, "16"), [35.1, -1.2]);
  assert.deepEqual(resolveCoordinates(null, null, "31"), WILAYA_COORDINATES["31"]);
  assert.deepEqual(resolveCoordinates(null, null, "99"), WILAYA_COORDINATES["16"]);
});

test("isRamadan detects Ramadan 1448 (Feb 2027) and not November 2026", () => {
  assert.equal(isRamadan(new Date("2027-02-20T12:00:00Z")), true);
  assert.equal(isRamadan(new Date("2026-11-28T12:00:00Z")), false);
});

test("minutesToHHmm formats correctly", () => {
  assert.equal(minutesToHHmm(1127), "18:47");
  assert.equal(minutesToHHmm(5), "00:05");
});

test("splitEqually distributes remainder without losing a dinar", () => {
  assert.deepEqual(splitEqually(1000, 3), [334, 333, 333]);
  assert.equal(splitEqually(7543, 6).reduce((a, b) => a + b, 0), 7543);
  assert.deepEqual(splitEqually(500, 0), [500]);
});

test("sumSelectedLines only sums the chosen dishes", () => {
  const lines = [
    { id: "a", totalPriceDZD: 1200 },
    { id: "b", totalPriceDZD: 800 },
    { id: "c", totalPriceDZD: 450 },
  ];
  assert.equal(sumSelectedLines(lines, ["a", "c"]), 1650);
  assert.equal(sumSelectedLines(lines, []), 0);
});

test("estimateWaitMinutes scales with position and tables", () => {
  assert.equal(estimateWaitMinutes(1, 90, 10), 10);
  assert.equal(estimateWaitMinutes(3, 90, 10), 30);
  assert.ok(estimateWaitMinutes(3, 90, 2) > estimateWaitMinutes(3, 90, 10));
  assert.equal(estimateWaitMinutes(1, 90, 100), 5);
});

test("formatTicketCode yields 4 uppercase chars", () => {
  assert.equal(formatTicketCode("a3f2c1d0-1111-2222-3333-444455556666"), "A3F2");
});

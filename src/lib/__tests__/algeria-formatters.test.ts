import test from "node:test";
import assert from "node:assert/strict";
import {
  formatDZD,
  normalizeAlgerianPhone,
  isValidAlgerianPhone,
} from "../algeria-formatters";

test("formatDZD formats Algerian Dinars cleanly", () => {
  assert.equal(formatDZD(2400), "2 400 DA");
  assert.equal(formatDZD(0), "0 DA");
  assert.equal(formatDZD(NaN), "0 DA");
});

test("normalizeAlgerianPhone normalizes local and international formats", () => {
  assert.equal(normalizeAlgerianPhone("0550 12 34 56"), "+213550123456");
  assert.equal(normalizeAlgerianPhone("00213 661-00-11-22"), "+213661001122");
  assert.equal(normalizeAlgerianPhone("+213 770123456"), "+213770123456");
  assert.equal(normalizeAlgerianPhone("021 63 12 34"), "+21321631234");
});

test("isValidAlgerianPhone validates mobile (05/06/07) and landline (02/03/04)", () => {
  assert.equal(isValidAlgerianPhone("0550123456"), true);
  assert.equal(isValidAlgerianPhone("0661123456"), true);
  assert.equal(isValidAlgerianPhone("0770123456"), true);
  assert.equal(isValidAlgerianPhone("021631234"), true);
  assert.equal(isValidAlgerianPhone("0800123456"), false);
  assert.equal(isValidAlgerianPhone("12345"), false);
});

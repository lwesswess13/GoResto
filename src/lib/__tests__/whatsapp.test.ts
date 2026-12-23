import test from "node:test";
import assert from "node:assert/strict";
import { buildWhatsAppUrl, buildReservationWhatsAppUrl } from "../whatsapp";

test("buildWhatsAppUrl normalizes Algerian phone and encodes message", () => {
  const url = buildWhatsAppUrl("0550 12 34 56", "Salam GoResto !");
  assert.equal(url, "https://wa.me/213550123456?text=Salam%20GoResto%20!");
});

test("buildReservationWhatsAppUrl generates review link when COMPLETED", () => {
  const url = buildReservationWhatsAppUrl({
    guestPhone: "0661 00 11 22",
    guestName: "Amine",
    restaurantName: "El Bahia",
    dateLabel: "samedi 28 novembre 2026",
    time: "20:00",
    covers: 4,
    referenceNumber: "GR-1234",
    status: "COMPLETED",
  });

  assert.ok(url.startsWith("https://wa.me/213661001122?text="));
  assert.ok(decodeURIComponent(url).includes("reviewRef=GR-1234"));
});

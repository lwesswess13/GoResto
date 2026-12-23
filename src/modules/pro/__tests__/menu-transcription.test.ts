import test from "node:test";
import assert from "node:assert/strict";
import {
  extractPriceDZDFromLine,
  inferPrepStation,
  parseMenuTextToStructuredCategories,
} from "../menu-transcription";

test("extractPriceDZDFromLine extracts DZD/DA prices accurately", () => {
  assert.deepEqual(extractPriceDZDFromLine("Chorba Frik - 450 DA"), {
    priceDZD: 450,
    cleanedText: "Chorba Frik",
  });
  assert.deepEqual(extractPriceDZDFromLine("Côtelettes d'agneau 2 200 DZD"), {
    priceDZD: 2200,
    cleanedText: "Côtelettes d'agneau",
  });
  assert.deepEqual(extractPriceDZDFromLine("ENTRÉES CHAUDES"), {
    priceDZD: null,
    cleanedText: "ENTRÉES CHAUDES",
  });
});

test("inferPrepStation assigns BAR, PASTRY, COLD_KITCHEN, GRILL, or HOT_KITCHEN", () => {
  assert.equal(inferPrepStation("Boissons", "Citronnade maison"), "BAR");
  assert.equal(inferPrepStation("Desserts", "Tiramisu"), "PASTRY");
  assert.equal(inferPrepStation("Entrées", "Salade César"), "COLD_KITCHEN");
  assert.equal(inferPrepStation("Grillades", "Brochettes Mixtes"), "GRILL");
  assert.equal(inferPrepStation("Plats", "Couscous Royal"), "HOT_KITCHEN");
});

test("parseMenuTextToStructuredCategories parses raw menu text into GoResto categories", () => {
  const raw = `
ENTRÉES
Chorba Frik - 450 DA
Bourek Viande (2 pièces) - 350 DA

GRILLADES
Entrecôte Grillée - 2 400 DA
Sauce poivre et frites maison

BOISSONS
Mojito Menthe - 500 DA
`;

  const categories = parseMenuTextToStructuredCategories(raw);
  assert.equal(categories.length, 3);
  assert.equal(categories[0]?.nameFr, "ENTRÉES");
  assert.equal(categories[0]?.items.length, 2);
  assert.equal(categories[0]?.items[1]?.description, "2 pièces");
  assert.equal(categories[1]?.nameFr, "GRILLADES");
  assert.equal(categories[1]?.items[0]?.priceDZD, 2400);
  assert.equal(
    categories[1]?.items[0]?.description,
    "Sauce poivre et frites maison"
  );
  assert.equal(categories[2]?.items[0]?.station, "BAR");
});

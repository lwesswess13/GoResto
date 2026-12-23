export const ALGIERS_WILAYA_CODE = "16";

export const ALGIERS_ZONES = [
  "Hydra & Val d’Hydra",
  "Sidi Yahia",
  "Dely Ibrahim",
  "Ben Aknoun",
  "El Biar",
  "Aïn Benian & La Madrague",
  "Club des Pins & Staoueli",
  "Alger-Centre & Didouche",
  "Kouba",
  "Bab Ezzouar",
  "Cheraga & Ouled Fayet",
  "Draria & Saoula",
] as const;

export function expandAlgiersZoneTerms(zone: string): string[] {
  return zone
    .split(/&|,/)
    .map((t) => t.trim())
    .filter(Boolean);
}

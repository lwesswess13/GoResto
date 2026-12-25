import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDayAvailabilitySlots } from "@/modules/reservations/availability";

const AvailabilityQuerySchema = z.object({
  restaurantId: z.string().trim().min(1, "restaurantId requis").max(100),
  date: z.iso.date("Format de date invalide (YYYY-MM-DD attendu)"),
  covers: z.coerce
    .number()
    .int("Le nombre de couverts doit être un entier")
    .min(1, "Minimum 1 couvert")
    .max(50, "Maximum 50 couverts")
    .default(2),
});

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const parsed = AvailabilityQuerySchema.safeParse({
      restaurantId: searchParams.get("restaurantId") ?? "",
      date: searchParams.get("date") ?? "",
      covers: searchParams.get("covers") ?? undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Paramètres invalides",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { restaurantId, date, covers } = parsed.data;
    const data = await getDayAvailabilitySlots(restaurantId, date, covers);

    return NextResponse.json(data);
  } catch (error) {
    console.error("Erreur API availability:", error);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}

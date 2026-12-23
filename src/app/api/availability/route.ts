import { NextRequest, NextResponse } from "next/server";
import { getDayAvailabilitySlots } from "@/modules/reservations/availability";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const restaurantId = searchParams.get("restaurantId");
    const date = searchParams.get("date");
    const covers = parseInt(searchParams.get("covers") || "2", 10);

    if (!restaurantId || !date) {
      return NextResponse.json({ error: "Paramètres manquants" }, { status: 400 });
    }

    const data = await getDayAvailabilitySlots(restaurantId, date, covers);

    return NextResponse.json(data);
  } catch (error) {
    console.error("Erreur API availability:", error);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}

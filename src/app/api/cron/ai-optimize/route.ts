import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { runAiSelfImprovementCycle } from "@/lib/ai/self-improve";

async function isAuthorized(req: NextRequest): Promise<boolean> {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = req.headers.get("authorization");
  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    return true;
  }

  const session = await auth().catch(() => null);
  return (
    session?.user?.role === "ADMIN" || session?.user?.role === "SUPER_ADMIN"
  );
}

export async function GET(req: NextRequest) {
  if (!(await isAuthorized(req))) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }

  try {
    const result = await runAiSelfImprovementCycle();
    return NextResponse.json({ success: true, result });
  } catch (error) {
    console.error("Erreur cron ai-optimize:", error);
    return NextResponse.json(
      { success: false, error: "Échec du cycle d'optimisation" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  return GET(req);
}

import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { getRequestMeta, sanitizeText } from "@/lib/security-guards";
import { handleConciergeMessage } from "@/lib/ai/concierge-agent";

const ConciergeWebhookSchema = z.object({
  channel: z.enum(["TELEGRAM", "WHATSAPP"]).default("WHATSAPP"),
  restaurantId: z.string().uuid(),
  senderPhone: z.string().max(30).optional(),
  senderName: z.string().max(120).optional(),
  message: z.string().trim().min(1).max(1000),
});

export async function POST(req: NextRequest) {
  try {
    const configuredSecret = process.env.AI_CONCIERGE_WEBHOOK_SECRET?.trim();
    if (!configuredSecret) {
      return NextResponse.json(
        { error: "AI_CONCIERGE_WEBHOOK_SECRET non configuré" },
        { status: 500 }
      );
    }

    const provided = req.headers.get("x-concierge-secret")?.trim() ?? "";
    const a = Buffer.from(provided);
    const b = Buffer.from(configuredSecret);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    }

    const reqMeta = await getRequestMeta();
    const rl = checkRateLimit(
      `concierge:${reqMeta.ipAddress}`,
      RATE_LIMITS.API_MUTATION
    );
    if (!rl.allowed) {
      return NextResponse.json({ error: "Rate limit atteint" }, { status: 429 });
    }

    const body = await req.json();
    const parsed = ConciergeWebhookSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Payload invalide" },
        { status: 400 }
      );
    }

    const result = await handleConciergeMessage({
      restaurantId: parsed.data.restaurantId,
      channel: parsed.data.channel,
      senderPhone: parsed.data.senderPhone,
      senderName: parsed.data.senderName
        ? sanitizeText(parsed.data.senderName, 120)
        : undefined,
      message: sanitizeText(parsed.data.message, 1000),
    });

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error("Erreur POST /api/webhooks/ai-concierge:", error);
    return NextResponse.json(
      { success: false, error: "Erreur serveur concierge" },
      { status: 500 }
    );
  }
}

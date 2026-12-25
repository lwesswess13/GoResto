import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { getRequestMeta } from "@/lib/security-guards";

const TelemetrySchema = z.object({
  eventType: z.enum([
    "RESERVATION_ABANDONED",
    "SEARCH_NO_RESULTS",
    "API_ERROR",
    "VALIDATION_ERROR",
    "RESERVATION_CANCELLED",
    "RESERVATION_CONFIRMED",
    "NO_SLOTS_AVAILABLE",
  ]),
  path: z.string().max(200).optional(),
  restaurantId: z.string().uuid().optional().nullable(),
  query: z.string().max(120).optional().nullable(),
  step: z.string().max(60).optional().nullable(),
  errorMessage: z.string().max(300).optional().nullable(),
  metadata: z
    .record(
      z.string().max(64),
      z.union([z.string().max(500), z.number(), z.boolean(), z.null()])
    )
    .optional(),
});

export async function POST(req: NextRequest) {
  try {
    const meta = await getRequestMeta();
    const rl = checkRateLimit(
      `telemetry:${meta.ipAddress}`,
      RATE_LIMITS.API_MUTATION
    );
    if (!rl.allowed) {
      return NextResponse.json({ ok: false }, { status: 429 });
    }

    const body = await req.json();
    const parsed = TelemetrySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    const session = await auth().catch(() => null);
    const data = parsed.data;

    await prisma.analyticsEvent.create({
      data: {
        eventType: data.eventType,
        path: data.path ?? null,
        restaurantId: data.restaurantId ?? null,
        userId: session?.user?.id ?? null,
        query: data.query?.trim() || null,
        step: data.step ?? null,
        errorMessage: data.errorMessage ?? null,
        metadata: data.metadata
          ? (data.metadata as Prisma.InputJsonValue)
          : Prisma.JsonNull,
      },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}

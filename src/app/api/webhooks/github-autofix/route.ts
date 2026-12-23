import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { sendTelegramAdminAlert } from "@/lib/notifications";

const WebhookPayloadSchema = z.object({
  bugId: z.string().min(4).max(100),
  status: z.enum(["PR_READY", "FAILED"]),
  prNumber: z.number().int().positive().optional(),
  prUrl: z.string().url().optional(),
  branchName: z.string().max(150).optional(),
  previewUrl: z.string().url().optional(),
  aiSummary: z.string().max(4000).optional(),
  aiPatchDiff: z.string().max(100_000).optional(),
});

function verifyTimingSafeSecret(
  rawBody: string,
  signatureHeader: string | null,
  authHeader: string | null,
  secret: string
): boolean {
  if (signatureHeader) {
    const expected = `sha256=${crypto
      .createHmac("sha256", secret)
      .update(rawBody)
      .digest("hex")}`;
    const a = Buffer.from(signatureHeader);
    const b = Buffer.from(expected);
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      return true;
    }
  }

  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    const a = Buffer.from(token);
    const b = Buffer.from(secret);
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      return true;
    }
  }

  return false;
}

export async function POST(req: NextRequest) {
  try {
    const secret = process.env.AUTOFIX_WEBHOOK_SECRET?.trim();
    if (!secret) {
      return NextResponse.json(
        { error: "AUTOFIX_WEBHOOK_SECRET non configuré" },
        { status: 500 }
      );
    }

    const rawBody = await req.text();
    const sig = req.headers.get("x-autofix-signature");
    const authHdr = req.headers.get("authorization");

    if (!verifyTimingSafeSecret(rawBody, sig, authHdr, secret)) {
      return NextResponse.json({ error: "Signature invalide" }, { status: 401 });
    }

    const parsed = WebhookPayloadSchema.safeParse(JSON.parse(rawBody));
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Payload webhook invalide" },
        { status: 400 }
      );
    }

    const data = parsed.data;

    const updated = await prisma.bugReport.update({
      where: { id: data.bugId },
      data: {
        status: data.status,
        prNumber: data.prNumber ?? null,
        prUrl: data.prUrl ?? null,
        branchName: data.branchName ?? null,
        previewUrl: data.previewUrl ?? null,
        aiSummary: data.aiSummary ?? null,
        aiPatchDiff: data.aiPatchDiff ?? null,
      },
    });

    if (data.status === "PR_READY") {
      await sendTelegramAdminAlert({
        title: `✅ Fix IA prêt pour Bug #${updated.id.slice(-6)} — Vérifier dans l'admin`,
        details: `${updated.title}\nPR #${updated.prNumber ?? "?"}: ${updated.prUrl ?? ""}`,
        adminPath: "/admin/bugs",
      });
    } else {
      await sendTelegramAdminAlert({
        title: `⚠️ Échec autofix IA pour Bug #${updated.id.slice(-6)}`,
        details: data.aiSummary || "Le build ou la génération du patch a échoué.",
        adminPath: "/admin/bugs",
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Erreur POST /api/webhooks/github-autofix:", error);
    return NextResponse.json({ error: "Erreur webhook" }, { status: 500 });
  }
}

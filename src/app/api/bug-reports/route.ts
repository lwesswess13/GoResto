import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { getRequestMeta, sanitizeText } from "@/lib/security-guards";
import { sendTelegramAdminAlert } from "@/lib/notifications";
import { Prisma } from "@prisma/client";

const ConsoleErrorSchema = z.object({
  type: z.enum(["error", "unhandledrejection"]),
  message: z.string().max(400),
  source: z.string().max(250).optional(),
  timestamp: z.string().max(64).optional(),
});

const CreateBugReportSchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().min(5).max(1500),
  pageUrl: z.string().trim().max(500),
  consoleErrors: z.array(ConsoleErrorSchema).max(10).optional().default([]),
  userAgent: z.string().max(300).optional(),
  viewport: z.string().max(40).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const reqMeta = await getRequestMeta();
    const rl = checkRateLimit(
      `bug-report:${reqMeta.ipAddress}`,
      RATE_LIMITS.AUTH // max 5 signalements / 15 min par IP
    );
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, error: "Trop de signalements récents. Réessayez plus tard." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = CreateBugReportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message ?? "Données invalides.",
        },
        { status: 400 }
      );
    }

    const session = await auth();
    const cleanTitle = sanitizeText(parsed.data.title, 120);
    const cleanDescription = sanitizeText(parsed.data.description, 1500);
    const cleanPageUrl = sanitizeText(parsed.data.pageUrl, 500);
    const cleanErrors = parsed.data.consoleErrors.map((err) => ({
      type: err.type,
      message: sanitizeText(err.message, 350),
      source: err.source ? sanitizeText(err.source, 200) : undefined,
      timestamp: err.timestamp,
    }));

    const bug = await prisma.bugReport.create({
      data: {
        title: cleanTitle,
        description: cleanDescription,
        pageUrl: cleanPageUrl,
        consoleErrors: cleanErrors as unknown as Prisma.InputJsonValue,
        userAgent: parsed.data.userAgent
          ? sanitizeText(parsed.data.userAgent, 300)
          : null,
        viewport: parsed.data.viewport
          ? sanitizeText(parsed.data.viewport, 40)
          : null,
        reporterId: session?.user?.id ?? null,
        status: "OPEN",
      },
    });

    // Déclencher le repository_dispatch GitHub Action si configuré
    const ghToken = process.env.GITHUB_PAT?.trim();
    const ghOwner = process.env.GITHUB_REPO_OWNER?.trim();
    const ghRepo = process.env.GITHUB_REPO_NAME?.trim();

    if (ghToken && ghOwner && ghRepo) {
      const dispatchRes = await fetch(
        `https://api.github.com/repos/${encodeURIComponent(ghOwner)}/${encodeURIComponent(ghRepo)}/dispatches`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${ghToken}`,
            Accept: "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            event_type: "ai_bug_fix",
            client_payload: {
              bugId: bug.id,
              title: cleanTitle,
              description: cleanDescription,
              pageUrl: cleanPageUrl,
              consoleErrors: cleanErrors,
            },
          }),
        }
      );

      if (dispatchRes.ok) {
        await prisma.bugReport.update({
          where: { id: bug.id },
          data: { status: "ANALYZING" },
        });
      } else {
        console.error(
          "GitHub repository_dispatch failed:",
          dispatchRes.status,
          await dispatchRes.text()
        );
      }
    }

    await sendTelegramAdminAlert({
      title: `Nouveau bug #${bug.id.slice(-6)} signalé`,
      details: `${cleanTitle}\nPage: ${cleanPageUrl}`,
      adminPath: "/admin/bugs",
    });

    return NextResponse.json({ success: true, bugId: bug.id });
  } catch (error) {
    console.error("Erreur POST /api/bug-reports:", error);
    return NextResponse.json(
      { success: false, error: "Erreur serveur lors du signalement." },
      { status: 500 }
    );
  }
}

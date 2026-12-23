"use server";

import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { ReportCategory, ReportReporterType, ReportStatus } from "@prisma/client";
import { z } from "zod";
import { sendTelegramAdminAlert } from "@/lib/notifications";

const SubmitReportSchema = z.object({
  reporterType: z.enum(["CUSTOMER", "RESTAURATEUR"]),
  category: z.enum([
    "RESERVATION_ISSUE",
    "BILLING_DISPUTE",
    "ABUSE_OR_FAKE_REVIEW",
    "HYGIENE_OR_QUALITY",
    "TECHNICAL_BUG",
    "SUSPENSION_APPEAL",
    "OTHER",
  ]),
  restaurantId: z.string().uuid().optional().nullable(),
  reporterName: z.string().trim().min(2, "Nom requis (2 caractères min).").max(80),
  reporterPhone: z.string().trim().max(25).optional().nullable(),
  reporterEmail: z.string().trim().email("Email invalide.").optional().or(z.literal("")),
  subject: z.string().trim().min(3, "Objet requis.").max(120),
  description: z.string().trim().min(10, "Décrivez le problème (10 caractères min).").max(2000),
});

export async function submitReportAction(
  rawInput: z.infer<typeof SubmitReportSchema>
): Promise<{ success: boolean; reportId?: string; error?: string }> {
  const parsed = SubmitReportSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Formulaire invalide.",
    };
  }

  const session = await auth();
  const data = parsed.data;

  try {
    const created = await prisma.report.create({
      data: {
        reporterType: data.reporterType as ReportReporterType,
        category: data.category as ReportCategory,
        restaurantId: data.restaurantId || null,
        reporterId: session?.user?.id ?? null,
        reporterName: data.reporterName,
        reporterPhone: data.reporterPhone?.trim() || null,
        reporterEmail: data.reporterEmail?.trim() || session?.user?.email || null,
        subject: data.subject,
        description: data.description,
      },
    });

    revalidatePath("/admin");
    revalidatePath("/admin/reports");

    void sendTelegramAdminAlert({
      title: `Nouveau ticket (${data.reporterType} · ${data.category})`,
      details: `${data.reporterName} : ${data.subject}`,
      adminPath: "/admin/reports",
    });

    return { success: true, reportId: created.id };
  } catch (err) {
    console.error("submitReportAction error:", err);
    return {
      success: false,
      error: "Impossible d'envoyer le signalement pour le moment.",
    };
  }
}

export async function updateReportAdminAction(input: {
  reportId: string;
  status: ReportStatus;
  adminNote?: string;
}): Promise<{ success: boolean; error?: string }> {
  const session = await auth();
  if (!session?.user?.id) {
    return { success: false, error: "Non authentifié." };
  }
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { role: true },
  });
  if (user?.role !== "ADMIN" && user?.role !== "SUPER_ADMIN") {
    return { success: false, error: "Permissions administrateur requises." };
  }

  const isClosing = input.status === "RESOLVED" || input.status === "DISMISSED";

  await prisma.report.update({
    where: { id: input.reportId },
    data: {
      status: input.status,
      ...(input.adminNote !== undefined ? { adminNote: input.adminNote.trim() || null } : {}),
      resolvedAt: isClosing ? new Date() : null,
    },
  });

  revalidatePath("/admin");
  revalidatePath("/admin/reports");
  return { success: true };
}

"use server";

import prisma from "@/lib/prisma";
import { requireTenantAccess } from "@/lib/rbac";
import { revalidatePath } from "next/cache";
import { randomBytes } from "crypto";
import { z } from "zod";
import { WaitlistStatus } from "@prisma/client";

// ---------------------------------------------------------------------------
// MODE IFTAR / RAMADAN
// ---------------------------------------------------------------------------

const IftarSettingsSchema = z.object({
  restaurantId: z.string().uuid(),
  iftarModeEnabled: z.boolean(),
  iftarMenuDescription: z.string().trim().max(1000).optional().nullable(),
  iftarMenuPriceDZD: z.number().int().min(0).max(100000).optional().nullable(),
  iftarOffsetMinutes: z.number().int().min(-10).max(20),
});

export async function updateIftarSettingsAction(
  rawInput: z.infer<typeof IftarSettingsSchema>
) {
  const parsed = IftarSettingsSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Paramètres invalides." };
  }
  const input = parsed.data;
  await requireTenantAccess(input.restaurantId, "manage_menu");

  await prisma.restaurant.update({
    where: { id: input.restaurantId },
    data: {
      iftarModeEnabled: input.iftarModeEnabled,
      iftarMenuDescription: input.iftarMenuDescription || null,
      iftarMenuPriceDZD: input.iftarMenuPriceDZD ?? null,
      iftarOffsetMinutes: input.iftarOffsetMinutes,
    },
  });

  revalidatePath("/pro/iftar");
  revalidatePath("/pro/reservations");
  revalidatePath("/restaurants");
  return { success: true };
}

// ---------------------------------------------------------------------------
// BORNE KIOSQUE & LISTE D'ATTENTE (réglages)
// ---------------------------------------------------------------------------

export async function setKioskEnabledAction(restaurantId: string, enabled: boolean) {
  await requireTenantAccess(restaurantId, "manage_staff");

  await prisma.restaurant.update({
    where: { id: restaurantId },
    data: enabled
      ? { kioskEnabled: true, kioskToken: randomBytes(24).toString("hex") }
      : { kioskEnabled: false, kioskToken: null },
  });

  revalidatePath("/pro/ecrans");
  return { success: true };
}

export async function setWaitlistEnabledAction(restaurantId: string, enabled: boolean) {
  await requireTenantAccess(restaurantId, "manage_tables");
  await prisma.restaurant.update({
    where: { id: restaurantId },
    data: { waitlistEnabled: enabled },
  });
  revalidatePath("/pro/waitlist");
  return { success: true };
}

// ---------------------------------------------------------------------------
// GESTION DE LA LISTE D'ATTENTE (salle)
// ---------------------------------------------------------------------------

const TRANSITIONS: Record<"NOTIFY" | "SEAT" | "CANCEL" | "NO_SHOW", WaitlistStatus> = {
  NOTIFY: "NOTIFIED",
  SEAT: "SEATED",
  CANCEL: "CANCELLED",
  NO_SHOW: "NO_SHOW",
};

export async function updateWaitlistEntryAction(
  restaurantId: string,
  entryId: string,
  action: keyof typeof TRANSITIONS
) {
  await requireTenantAccess(restaurantId, "manage_tables");

  const now = new Date();
  const status = TRANSITIONS[action];
  if (!status) return { success: false, error: "Action inconnue." };

  await prisma.waitlistEntry.updateMany({
    where: { id: entryId, restaurantId },
    data: {
      status,
      ...(action === "NOTIFY" ? { notifiedAt: now } : {}),
      ...(action === "SEAT" ? { seatedAt: now, closedAt: now } : {}),
      ...(action === "CANCEL" || action === "NO_SHOW" ? { closedAt: now } : {}),
    },
  });

  revalidatePath("/pro/waitlist");
  return { success: true };
}

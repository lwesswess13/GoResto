import { z } from "zod";
import { parseISO, isValid } from "date-fns";
import { callGeminiStructured } from "./client";
import { getAvailableSlots } from "@/lib/availability-engine";
import { createReservationAtomic } from "@/modules/reservations/engine-actions";
import {
  isValidAlgerianPhone,
  normalizeAlgerianPhone,
} from "@/lib/algeria-formatters";
import { sendTelegramAdminAlert } from "@/lib/notifications";
import prisma from "@/lib/prisma";

const ConciergeIntentSchema = z.object({
  intent: z.enum([
    "CHECK_AVAILABILITY",
    "REQUEST_CONFIRMATION",
    "CONFIRM_BOOKING",
    "HANDOFF_TO_HUMAN",
    "GENERAL_INFO",
  ]),
  language: z.enum(["FR", "AR", "DARIJA"]).default("FR"),
  date: z.string().optional(), // YYYY-MM-DD
  time: z.string().optional(), // HH:mm
  partySize: z.number().int().min(1).max(30).optional(),
  guestName: z.string().max(120).optional(),
  guestPhone: z.string().max(30).optional(),
  userExplicitlyConfirmed: z.boolean().default(false),
  handoffReason: z.string().max(300).optional(),
  replyDraft: z.string().max(600),
});

export interface ConciergeResponse {
  action: string;
  replyText: string;
  referenceNumber?: string;
  passUrl?: string;
}

export async function handleConciergeMessage(params: {
  restaurantId: string;
  message: string;
  senderPhone?: string;
  senderName?: string;
  channel: "TELEGRAM" | "WHATSAPP";
}): Promise<ConciergeResponse> {
  const restaurant = await prisma.restaurant.findUnique({
    where: { id: params.restaurantId },
    select: { id: true, name: true, status: true, address: true, phone: true },
  });

  if (!restaurant || restaurant.status !== "ACTIVE") {
    return {
      action: "UNAVAILABLE",
      replyText: "Cet établissement n'est pas disponible actuellement.",
    };
  }

  const todayIso = new Date().toISOString().slice(0, 10);

  let parsedIntent: z.infer<typeof ConciergeIntentSchema>;
  try {
    parsedIntent = await callGeminiStructured({
      systemPrompt: `Tu es le concierge de réservation 24/7 du restaurant "${restaurant.name}" à Alger.
Tu comprends parfaitement le français, l'arabe et le darija algérien.
Aujourd'hui nous sommes le ${todayIso}.
Extrais l'intention et réponds dans la langue du client.
Règles strictes :
- Si le client demande une dispo sans avoir confirmé explicitement, utilise CHECK_AVAILABILITY ou REQUEST_CONFIRMATION.
- N'utilise CONFIRM_BOOKING QUE si le client a explicitement dit oui / confirmé pour une date, heure et nombre de personnes précis.
- Si c'est une plainte, une privatisation ou une demande hors réservation standard, utilise HANDOFF_TO_HUMAN.
Réponds en JSON strict selon le schéma.`,
      parts: [
        {
          text: `Message client (${params.channel}): "${params.message}"
Téléphone expéditeur connu: ${params.senderPhone || "inconnu"}
Nom expéditeur connu: ${params.senderName || "inconnu"}`,
        },
      ],
      schema: ConciergeIntentSchema,
      timeoutMs: 14_000,
    });
  } catch {
    return {
      action: "FALLBACK",
      replyText: `Bonjour ! Pour réserver chez ${restaurant.name}, indiquez-nous la date, l'heure et le nombre de personnes (ou appelez le ${restaurant.phone}).`,
    };
  }

  if (parsedIntent.intent === "HANDOFF_TO_HUMAN") {
    await sendTelegramAdminAlert({
      title: `Transfert Concierge (${params.channel}) — ${restaurant.name}`,
      details: `Client: ${params.senderName || params.senderPhone || "Anonyme"}\nRaison: ${parsedIntent.handoffReason || "Demande spécifique"}\nMessage: "${params.message}"`,
      adminPath: "/pro/reservations",
    });

    return {
      action: "HANDOFF_TO_HUMAN",
      replyText:
        parsedIntent.replyDraft ||
        `Votre demande a bien été transmise à l'équipe de ${restaurant.name}, qui vous répondra très rapidement.`,
    };
  }

  const targetDateStr = parsedIntent.date || todayIso;
  const parsedDate = parseISO(targetDateStr);
  const partySize = parsedIntent.partySize ?? 2;

  if (
    parsedIntent.intent === "CHECK_AVAILABILITY" ||
    parsedIntent.intent === "REQUEST_CONFIRMATION"
  ) {
    if (!isValid(parsedDate)) {
      return {
        action: "NEED_DATE",
        replyText: "Quelle date souhaitez-vous réserver ?",
      };
    }

    const slots = await getAvailableSlots(
      restaurant.id,
      parsedDate,
      partySize
    );
    const openTimes = slots
      .filter((s) => s.available)
      .slice(0, 5)
      .map((s) => s.time);

    if (openTimes.length === 0) {
      return {
        action: "NO_SLOTS",
        replyText: `Désolé, il n'y a plus de table disponible le ${targetDateStr} pour ${partySize} personne(s). Souhaitez-vous essayer un autre jour ?`,
      };
    }

    const suggestedTime =
      parsedIntent.time && openTimes.includes(parsedIntent.time)
        ? parsedIntent.time
        : openTimes[0];

    return {
      action: "REQUEST_CONFIRMATION",
      replyText: `Tables disponibles le ${targetDateStr} pour ${partySize} pers. : ${openTimes.join(", ")}. Répondez "Oui je confirme ${suggestedTime}" avec votre nom pour valider !`,
    };
  }

  if (
    parsedIntent.intent === "CONFIRM_BOOKING" &&
    parsedIntent.userExplicitlyConfirmed &&
    parsedIntent.time &&
    isValid(parsedDate)
  ) {
    const rawPhone = parsedIntent.guestPhone || params.senderPhone || "";
    if (!isValidAlgerianPhone(rawPhone)) {
      return {
        action: "NEED_PHONE",
        replyText:
          "Merci ! Indiquez votre numéro algérien (ex: 0550 12 34 56) pour recevoir votre pass QR.",
      };
    }

    const guestPhone = normalizeAlgerianPhone(rawPhone);
    const guestName =
      parsedIntent.guestName || params.senderName || "Client Concierge";

    const created = await createReservationAtomic({
      restaurantId: restaurant.id,
      type: "ONLINE",
      date: targetDateStr,
      time: parsedIntent.time,
      partySize,
      guestName,
      guestPhone,
      source: "WEB",
    });

    if (!created.success || !created.referenceNumber) {
      return {
        action: "BOOKING_FAILED",
        replyText:
          created.error ??
          "Ce créneau vient d'être pris. Souhaitez-vous un autre horaire ?",
      };
    }

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://goresto.dz";
    const passUrl = `${baseUrl}/reservation/${created.referenceNumber}/pass`;

    return {
      action: "BOOKING_CONFIRMED",
      referenceNumber: created.referenceNumber,
      passUrl,
      replyText: `Table confirmée chez ${restaurant.name} le ${targetDateStr} à ${parsedIntent.time} (${partySize} pers.) ! Réf: ${created.referenceNumber}. Votre Pass QR : ${passUrl}`,
    };
  }

  return {
    action: "GENERAL_INFO",
    replyText: parsedIntent.replyDraft,
  };
}

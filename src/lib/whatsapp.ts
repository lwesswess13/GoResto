import { normalizeAlgerianPhone } from "./algeria-formatters";

/**
 * Construit un lien WhatsApp Click-to-Chat (wa.me) gratuit, sans API payante.
 */
export function buildWhatsAppUrl(phone: string, message: string): string {
  const normalized = normalizeAlgerianPhone(phone).replace(/^\+/, "").replace(/\D/g, "");
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export function buildReservationWhatsAppUrl(params: {
  guestPhone: string;
  guestName: string;
  restaurantName: string;
  dateLabel: string;
  time: string;
  covers: number;
  referenceNumber: string;
  status: string;
}): string {
  const baseUrl =
    typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_APP_URL || "https://goresto.dz";

  if (params.status === "COMPLETED") {
    const reviewUrl = `${baseUrl}/account/reservations?reviewRef=${params.referenceNumber}`;
    const msg =
      `Salam ${params.guestName} ! Merci pour votre visite chez ${params.restaurantName}. ` +
      `Partagez votre avis certifié GoResto (Réf ${params.referenceNumber}) : ${reviewUrl}`;
    return buildWhatsAppUrl(params.guestPhone, msg);
  }

  const passUrl = `${baseUrl}/reservation/${params.referenceNumber}/pass`;
  const msg =
    `Salam ${params.guestName}, votre réservation chez ${params.restaurantName} ` +
    `(${params.covers} pers.) le ${params.dateLabel} à ${params.time} est enregistrée (Réf : ${params.referenceNumber}). ` +
    `Votre Pass QR : ${passUrl}`;

  return buildWhatsAppUrl(params.guestPhone, msg);
}

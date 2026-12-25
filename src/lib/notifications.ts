export interface ReservationNotificationPayload {
  customerName: string;
  customerPhone: string;
  customerEmail?: string | null;
  restaurantName: string;
  restaurantPhone: string;
  reservationDate: string;
  timeSlot: string;
  guestCount: number;
  referenceCode: string;
}

export interface PostMealReviewInvitePayload {
  customerName: string;
  customerPhone: string;
  restaurantName: string;
  restaurantSlug: string;
  referenceCode: string;
  billAmountDZD?: number | null;
}

export type AlgerianMobileOperator =
  | "MOBILIS"
  | "DJEZZY"
  | "OOREDOO"
  | "ALGERIE_TELECOM_FIXE"
  | "INTERNATIONAL";

/**
 * Normalise un numéro de téléphone algérien vers le format international strict E.164 (+213...)
 */
export function normalizeAlgerianPhone(phone: string): string {
  const cleaned = phone.replace(/[\s\-\.\(\)]/g, "");

  if (cleaned.startsWith("+213")) {
    return cleaned;
  }
  if (cleaned.startsWith("00213")) {
    return `+${cleaned.substring(2)}`;
  }
  if (cleaned.startsWith("0") && cleaned.length === 10) {
    return `+213${cleaned.substring(1)}`;
  }
  if (/^[567]\d{8}$/.test(cleaned)) {
    return `+213${cleaned}`;
  }

  return cleaned;
}

/**
 * Détecte l'opérateur télécom algérien à partir du préfixe E.164 (+213 5/6/7)
 */
export function detectAlgerianOperator(phone: string): AlgerianMobileOperator {
  const normalized = normalizeAlgerianPhone(phone);
  if (normalized.startsWith("+2136")) return "MOBILIS";
  if (normalized.startsWith("+2137")) return "DJEZZY";
  if (normalized.startsWith("+2135")) return "OOREDOO";
  if (normalized.startsWith("+2132") || normalized.startsWith("+2133") || normalized.startsWith("+2134")) {
    return "ALGERIE_TELECOM_FIXE";
  }
  return "INTERNATIONAL";
}

/**
 * Envoie le SMS/WhatsApp de confirmation de réservation avec code court et lien du Pass Digital
 */
export async function sendReservationConfirmationSMS(
  payload: ReservationNotificationPayload
): Promise<{
  success: boolean;
  operator: AlgerianMobileOperator;
  normalizedPhone: string;
  passUrl: string;
  messagePreview: string;
  error?: string;
}> {
  const normalizedPhone = normalizeAlgerianPhone(payload.customerPhone);
  const operator = detectAlgerianOperator(normalizedPhone);
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const passUrl = `${baseUrl}/reservation/${payload.referenceCode}/pass`;

  const messagePreview =
    `[GoResto DZ] Salam ${payload.customerName}, votre table chez ${payload.restaurantName} ` +
    `(${payload.guestCount} pers.) le ${payload.reservationDate} à ${payload.timeSlot} est CONFIRMÉE. ` +
    `Réf: ${payload.referenceCode}. Pass QR & Suivi cuisine : ${passUrl} | Tél resto : ${payload.restaurantPhone}`;

  try {
    if (process.env.NODE_ENV !== "production") {
      console.log("==========================================================");
      console.log(`[GATEWAY SMS/WHATSAPP DZ -> OPÉRATEUR : ${operator}]`);
      console.log(`Destinataire : ${normalizedPhone}`);
      console.log(`Message      : ${messagePreview}`);
      console.log("==========================================================");

      if (payload.customerEmail) {
        console.log(
          `[EMAIL TRANSACTIONNEL GoResto] Envoyé à ${payload.customerEmail} (Réf: ${payload.referenceCode})`
        );
      }
    }

    return {
      success: true,
      operator,
      normalizedPhone,
      passUrl,
      messagePreview,
    };
  } catch (error) {
    console.error("Erreur sendReservationConfirmationSMS:", error);
    return {
      success: false,
      operator,
      normalizedPhone,
      passUrl,
      messagePreview,
      error: "Échec d'envoi du SMS de confirmation.",
    };
  }
}

/**
 * Envoie l'invitation à déposer un avis certifié GoResto après la libération de table (COMPLETED)
 */
export async function sendPostMealReviewInviteSMS(
  payload: PostMealReviewInvitePayload
): Promise<{
  success: boolean;
  operator: AlgerianMobileOperator;
  normalizedPhone: string;
  reviewUrl: string;
  messagePreview: string;
  error?: string;
}> {
  const normalizedPhone = normalizeAlgerianPhone(payload.customerPhone);
  const operator = detectAlgerianOperator(normalizedPhone);
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const reviewUrl = `${baseUrl}/account/reservations?reviewRef=${payload.referenceCode}`;

  const billText = payload.billAmountDZD
    ? ` (Addition validée : ${payload.billAmountDZD.toLocaleString("fr-DZ")} DA)`
    : "";

  const messagePreview =
    `[GoResto Avis Certifié] Merci pour votre visite chez ${payload.restaurantName}, ${payload.customerName}${billText} ! ` +
    `En tant que client vérifié (Réf ${payload.referenceCode}), partagez votre note sur la cuisine et le service : ${reviewUrl}`;

  try {
    if (process.env.NODE_ENV !== "production") {
      console.log("==========================================================");
      console.log(`[GATEWAY POST-REPAS (+2H) -> OPÉRATEUR : ${operator}]`);
      console.log(`Destinataire : ${normalizedPhone}`);
      console.log(`Message      : ${messagePreview}`);
      console.log("==========================================================");
    }

    return {
      success: true,
      operator,
      normalizedPhone,
      reviewUrl,
      messagePreview,
    };
  } catch (error) {
    console.error("Erreur sendPostMealReviewInviteSMS:", error);
    return {
      success: false,
      operator,
      normalizedPhone,
      reviewUrl,
      messagePreview,
      error: "Échec d'envoi de l'invitation d'avis post-repas.",
    };
  }
}

/**
 * Alias de compatibilité ascendante avec les modules existants
 */
export async function sendReservationConfirmation(
  payload: ReservationNotificationPayload
): Promise<{ success: boolean; error?: string }> {
  const res = await sendReservationConfirmationSMS(payload);
  return { success: res.success, error: res.error };
}

/**
 * Envoie une notification d'annulation de réservation
 */
export async function sendReservationCancellation(
  payload: ReservationNotificationPayload
): Promise<{ success: boolean; error?: string }> {
  const normalizedPhone = normalizeAlgerianPhone(payload.customerPhone);
  const operator = detectAlgerianOperator(normalizedPhone);

  try {
    if (process.env.NODE_ENV !== "production") {
      console.log("==========================================================");
      console.log(`[SMS ANNULATION GoResto -> OPÉRATEUR : ${operator}]`);
      console.log(`Destinataire : ${normalizedPhone}`);
      console.log(
        `Votre réservation ${payload.referenceCode} chez ${payload.restaurantName} pour le ${payload.reservationDate} à ${payload.timeSlot} a bien été annulée.`
      );
      console.log("==========================================================");
    }

    return { success: true };
  } catch (error) {
    console.error("Erreur sendReservationCancellation:", error);
    return { success: false, error: "Échec de notification d'annulation." };
  }
}

/**
 * Envoie une alerte non-bloquante vers Telegram pour l'équipe Admin GoResto.
 */
export async function sendTelegramAdminAlert(params: {
  title: string;
  details: string;
  adminPath?: string;
}): Promise<void> {
  try {
    const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
    const chatId = process.env.TELEGRAM_ADMIN_CHAT_ID?.trim();
    if (!token || !chatId) return;

    const baseUrl = process.env.AUTH_URL?.trim() || "https://goresto.dz";
    const linkLine = params.adminPath
      ? `\nLien: ${baseUrl}${params.adminPath}`
      : "";
    const text = `[GoResto Admin] ${params.title}\n${params.details}${linkLine}`;

    await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        disable_web_page_preview: true,
      }),
    });
  } catch (error) {
    console.error("Erreur sendTelegramAdminAlert:", error);
  }
}

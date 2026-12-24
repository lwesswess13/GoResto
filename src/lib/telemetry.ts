"use client";

export type TelemetryEventType =
  | "RESERVATION_ABANDONED"
  | "SEARCH_NO_RESULTS"
  | "API_ERROR"
  | "VALIDATION_ERROR"
  | "RESERVATION_CANCELLED"
  | "RESERVATION_CONFIRMED"
  | "NO_SLOTS_AVAILABLE";

export interface TelemetryPayload {
  eventType: TelemetryEventType;
  path?: string;
  restaurantId?: string | null;
  query?: string | null;
  step?: string | null;
  errorMessage?: string | null;
  metadata?: Record<string, unknown>;
}

export function trackFrictionEvent(payload: TelemetryPayload): void {
  if (typeof window === "undefined") return;
  try {
    const body = JSON.stringify({
      ...payload,
      path: payload.path ?? window.location.pathname,
    });
    if (navigator.sendBeacon) {
      const blob = new Blob([body], { type: "application/json" });
      navigator.sendBeacon("/api/telemetry", blob);
      return;
    }
    void fetch("/api/telemetry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    });
  } catch {
    // Silencieux : la télémétrie ne doit jamais perturber l'UX
  }
}

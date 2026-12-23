import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";

export type RealtimeEventType =
  | "ORDER_CREATED"
  | "ORDER_UPDATED"
  | "ORDER_SUBMITTED"
  | "ORDER_ITEM_UPDATED"
  | "ORDER_PAID"
  | "ORDER_REFUNDED"
  | "TABLE_STATUS_CHANGED"
  | "TABLE_SESSION_ACTIVATED"
  | "RESERVATION_CREATED"
  | "RESERVATION_STATUS_CHANGED"
  | "QR_ORDER_RECEIVED"
  | "WAITER_CALLED"
  | "BILL_REQUESTED"
  | "MENU_AVAILABILITY_CHANGED"
  | "STOCK_LOW_ALERT"
  | "TAKEAWAY_ORDER_RECEIVED"
  | "RESTAURANT_TAKEAWAY_PAUSED";

export interface RealtimeMessage {
  id: string;
  restaurantId: string;
  eventType: RealtimeEventType;
  payload: Record<string, unknown>;
  createdAt: string;
}

type Subscriber = (msg: RealtimeMessage) => void;

const globalForBus = globalThis as unknown as {
  gorestoBus?: Map<string, Set<Subscriber>>;
};

const bus: Map<string, Set<Subscriber>> =
  globalForBus.gorestoBus ?? new Map<string, Set<Subscriber>>();

if (process.env.NODE_ENV !== "production") {
  globalForBus.gorestoBus = bus;
}

export function subscribeToRestaurantEvents(
  restaurantId: string,
  callback: Subscriber
): () => void {
  let subs = bus.get(restaurantId);
  if (!subs) {
    subs = new Set<Subscriber>();
    bus.set(restaurantId, subs);
  }
  subs.add(callback);

  return () => {
    const current = bus.get(restaurantId);
    if (current) {
      current.delete(callback);
      if (current.size === 0) {
        bus.delete(restaurantId);
      }
    }
  };
}

export async function emitRealtimeEvent(
  restaurantId: string,
  eventType: RealtimeEventType,
  payload: Record<string, unknown>,
  tx?: Prisma.TransactionClient
): Promise<RealtimeMessage> {
  const client = tx ?? prisma;

  const saved = await client.realtimeEvent.create({
    data: {
      restaurantId,
      eventType,
      payload: payload as Prisma.InputJsonValue,
    },
  });

  const message: RealtimeMessage = {
    id: saved.id,
    restaurantId,
    eventType,
    payload,
    createdAt: saved.createdAt.toISOString(),
  };

  const subs = bus.get(restaurantId);
  if (subs) {
    for (const cb of subs) {
      try {
        cb(message);
      } catch (err) {
        console.error("Realtime subscriber error:", err);
      }
    }
  }

  return message;
}

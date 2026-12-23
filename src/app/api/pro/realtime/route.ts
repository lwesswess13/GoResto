import { NextRequest } from "next/server";
import { requireTenantAccess } from "@/lib/rbac";
import { subscribeToRestaurantEvents, RealtimeMessage } from "@/lib/realtime";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest): Promise<Response> {
  const { searchParams } = new URL(req.url);
  const restaurantId = searchParams.get("restaurantId");
  const sinceParam = searchParams.get("since");

  if (!restaurantId) {
    return new Response(JSON.stringify({ error: "restaurantId requis" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    await requireTenantAccess(restaurantId);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Non autorisé";
    return new Response(JSON.stringify({ error: message }), {
      status: 403,
      headers: { "Content-Type": "application/json" },
    });
  }

  const encoder = new TextEncoder();
  let cleanup: (() => void) | null = null;
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const sendEvent = (event: string, data: unknown) => {
        try {
          const chunk = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
          controller.enqueue(encoder.encode(chunk));
        } catch {
          // Stream closed
        }
      };

      sendEvent("connected", {
        restaurantId,
        serverTime: new Date().toISOString(),
      });

      // Replay missed events since `sinceParam` if provided
      if (sinceParam) {
        const sinceDate = new Date(sinceParam);
        if (!Number.isNaN(sinceDate.getTime())) {
          const missed = await prisma.realtimeEvent.findMany({
            where: {
              restaurantId,
              createdAt: { gt: sinceDate },
            },
            orderBy: { createdAt: "asc" },
            take: 50,
          });
          for (const ev of missed) {
            sendEvent("pos_event", {
              id: ev.id,
              restaurantId: ev.restaurantId,
              eventType: ev.eventType,
              payload: ev.payload,
              createdAt: ev.createdAt.toISOString(),
            });
          }
        }
      }

      const unsubscribe = subscribeToRestaurantEvents(
        restaurantId,
        (msg: RealtimeMessage) => {
          sendEvent("pos_event", msg);
        }
      );

      heartbeatTimer = setInterval(() => {
        sendEvent("ping", { ts: Date.now() });
      }, 20000);

      cleanup = () => {
        unsubscribe();
        if (heartbeatTimer) clearInterval(heartbeatTimer);
      };

      req.signal.addEventListener("abort", () => {
        if (cleanup) cleanup();
        try {
          controller.close();
        } catch {
          // Already closed
        }
      });
    },
    cancel() {
      if (cleanup) cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

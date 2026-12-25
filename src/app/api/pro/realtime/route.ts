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
  let dbPollTimer: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const sentIds = new Set<string>();
      let lastSeenDate = sinceParam && !Number.isNaN(new Date(sinceParam).getTime())
        ? new Date(sinceParam)
        : new Date();

      const rememberSent = (id: string) => {
        sentIds.add(id);
        if (sentIds.size > 200) {
          const first = sentIds.values().next().value;
          if (first) sentIds.delete(first);
        }
      };

      const sendEvent = (event: string, data: unknown) => {
        if (closed) return;
        try {
          const chunk = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
          controller.enqueue(encoder.encode(chunk));
        } catch {
          // Stream closed
        }
      };

      const sendPosEvent = (msg: RealtimeMessage) => {
        if (sentIds.has(msg.id)) return;
        rememberSent(msg.id);
        const created = new Date(msg.createdAt);
        if (!Number.isNaN(created.getTime()) && created > lastSeenDate) {
          lastSeenDate = created;
        }
        sendEvent("pos_event", msg);
      };

      sendEvent("connected", {
        restaurantId,
        serverTime: new Date().toISOString(),
      });

      const pollDbEvents = async () => {
        if (closed) return;
        try {
          const rows = await prisma.realtimeEvent.findMany({
            where: {
              restaurantId,
              createdAt: { gt: lastSeenDate },
            },
            orderBy: { createdAt: "asc" },
            take: 50,
          });
          for (const ev of rows) {
            sendPosEvent({
              id: ev.id,
              restaurantId: ev.restaurantId,
              eventType: ev.eventType as RealtimeMessage["eventType"],
              payload: (ev.payload as Record<string, unknown>) ?? {},
              createdAt: ev.createdAt.toISOString(),
            });
          }
        } catch {
          // Ignore transient DB poll errors in stream
        }
      };

      // Replay missed events since `sinceParam` if provided
      if (sinceParam) {
        await pollDbEvents();
      }

      const unsubscribe = subscribeToRestaurantEvents(
        restaurantId,
        (msg: RealtimeMessage) => {
          sendPosEvent(msg);
        }
      );

      // Cross-instance fallback for serverless (Vercel): poll new DB events every 2.5s
      dbPollTimer = setInterval(() => {
        void pollDbEvents();
      }, 2500);

      heartbeatTimer = setInterval(() => {
        sendEvent("ping", { ts: Date.now() });
      }, 20000);

      cleanup = () => {
        closed = true;
        unsubscribe();
        if (dbPollTimer) clearInterval(dbPollTimer);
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

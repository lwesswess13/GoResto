"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  X,
  Send,
  Loader2,
  AlertTriangle,
  TrendingUp,
  MessageCircle,
  ArrowUpRight,
  CheckCircle2,
  Star,
  Zap,
} from "lucide-react";
import {
  askOwnerCopilotAction,
  executeCopilotSuggestedAction,
} from "@/modules/pro/copilot-actions";
import type {
  AssistantCard,
  SuggestedAction,
} from "@/lib/ai/copilot-types";
import { formatDZD } from "@/lib/algeria-formatters";

interface OwnerCopilotDrawerProps {
  restaurantId: string;
  restaurantName: string;
}

interface ChatMessage {
  role: "user" | "assistant";
  text: string;
  card?: AssistantCard;
  suggestedActions?: SuggestedAction[];
}

const SUGGESTED_QUESTIONS = [
  "Quel est mon plat le plus rentable ce mois-ci ?",
  "Détecte les anomalies caisse & marges",
  "Quels clients VIP relancer sur WhatsApp ?",
  "Combien j'ai encaissé cette semaine ?",
];

const BCG_LABELS: Record<
  "STAR" | "PUZZLE" | "PLOWHORSE" | "DOG",
  { label: string; className: string }
> = {
  STAR: {
    label: "Star",
    className: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
  },
  PUZZLE: {
    label: "Pépite",
    className: "bg-[#F59E0B]/20 text-[#F59E0B] border-[#F59E0B]/40",
  },
  PLOWHORSE: {
    label: "Piège à volume",
    className: "bg-sky-500/20 text-sky-300 border-sky-500/40",
  },
  DOG: {
    label: "Poids mort",
    className: "bg-rose-500/20 text-rose-300 border-rose-500/40",
  },
};

function buildWhatsAppUrl(phone: string, message: string): string {
  const digits = phone.replace(/[^\d+]/g, "").replace(/^0/, "213");
  return `https://wa.me/${encodeURIComponent(digits)}?text=${encodeURIComponent(
    message
  )}`;
}

export function OwnerCopilotDrawer({
  restaurantId,
  restaurantName,
}: OwnerCopilotDrawerProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [runningActionId, setRunningActionId] = useState<string | null>(null);
  const [completedActions, setCompletedActions] = useState<
    Record<string, string>
  >({});
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      text: `Salam ! Posez-moi une question sur votre caisse, vos marges, vos plats ou vos clients VIP chez ${restaurantName}.`,
    },
  ]);

  const sendQuestion = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed || loading) return;

    setMessages((prev) => [...prev, { role: "user", text: trimmed }]);
    setInput("");
    setLoading(true);

    const res = await askOwnerCopilotAction({
      restaurantId,
      question: trimmed,
    });
    setLoading(false);

    if (!res.success || !res.response) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: res.error ?? "Impossible de joindre le Copilot pour le moment.",
        },
      ]);
      return;
    }

    setMessages((prev) => [
      ...prev,
      {
        role: "assistant",
        text: res.response!.message,
        card: res.response!.card,
        suggestedActions: res.response!.suggestedActions,
      },
    ]);
  };

  const handleAction = async (action: SuggestedAction) => {
    if (action.type === "NAVIGATE") {
      const href = String(action.payload.href ?? "/pro");
      setOpen(false);
      router.push(href);
      return;
    }

    if (action.type === "SEND_WHATSAPP") {
      const phone = String(action.payload.phone ?? "");
      const message = String(action.payload.message ?? "");
      window.open(buildWhatsAppUrl(phone, message), "_blank", "noopener");
      setCompletedActions((prev) => ({
        ...prev,
        [action.id]: "WhatsApp ouvert",
      }));
      return;
    }

    setRunningActionId(action.id);
    const res = await executeCopilotSuggestedAction(restaurantId, action);
    setRunningActionId(null);

    if (res.success) {
      setCompletedActions((prev) => ({
        ...prev,
        [action.id]: res.message ?? "Action exécutée",
      }));
      router.refresh();
    } else {
      setCompletedActions((prev) => ({
        ...prev,
        [action.id]: res.error ?? "Échec de l'action",
      }));
    }
  };

  const renderCard = (card: AssistantCard) => {
    if (card.type === "EMPTY_STATE") {
      return (
        <div className="mt-2.5 rounded-xl border border-white/10 bg-[#12100E] p-3 space-y-2">
          <p className="text-[11px] text-[#A8A095]">{card.data.reason}</p>
          <Link
            href={card.data.ctaHref}
            onClick={() => setOpen(false)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#F59E0B]/15 border border-[#F59E0B]/30 px-2.5 py-1.5 text-[11px] font-bold text-[#F59E0B] hover:bg-[#F59E0B]/25"
          >
            <span>{card.data.ctaLabel}</span>
            <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>
      );
    }

    if (card.type === "MENU_PROFITABILITY") {
      return (
        <div className="mt-2.5 rounded-xl border border-white/10 bg-[#12100E] p-3 space-y-2">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#F59E0B]">
            <span className="flex items-center gap-1">
              <Star className="h-3 w-3" />
              Ingénierie Menu ({card.data.periodDays}j)
            </span>
          </div>
          <div className="space-y-1.5">
            {card.data.topDishes.slice(0, 4).map((d) => {
              const bcg = BCG_LABELS[d.bcgCategory];
              return (
                <div
                  key={d.menuItemId}
                  className="flex items-center justify-between gap-2 rounded-lg border border-white/5 bg-[#1A1715] px-2.5 py-1.5 text-[11px]"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-white truncate">{d.name}</p>
                    <div className="flex flex-wrap items-center gap-1 mt-0.5">
                      <span
                        className={`px-1.5 py-0.5 rounded border text-[9px] font-extrabold ${bcg.className}`}
                      >
                        {bcg.label}
                      </span>
                      <span className="text-[10px] text-[#A8A095]">
                        {d.qty} vendu{d.qty > 1 ? "s" : ""}
                      </span>
                      {d.missingCostPrice && (
                        <span className="text-[9px] text-amber-400">
                          • Coût manquant
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="font-mono font-extrabold text-[#F59E0B] shrink-0">
                    {formatDZD(d.revenueDZD)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    if (card.type === "ANOMALY_DETECTION") {
      return (
        <div className="mt-2.5 rounded-xl border border-white/10 bg-[#12100E] p-3 space-y-2">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-rose-400">
            <AlertTriangle className="h-3.5 w-3.5" />
            Alertes Caisse &amp; Marges
          </div>
          {card.data.alerts.length === 0 ? (
            <p className="text-[11px] text-emerald-400 font-semibold">
              Tout est sain sur la période.
            </p>
          ) : (
            <div className="space-y-1.5">
              {card.data.alerts.map((al, i) => (
                <div
                  key={i}
                  className={`rounded-lg border p-2 text-[11px] space-y-0.5 ${
                    al.severity === "HIGH"
                      ? "border-rose-500/40 bg-rose-500/10"
                      : al.severity === "MEDIUM"
                        ? "border-amber-500/40 bg-amber-500/10"
                        : "border-white/10 bg-[#1A1715]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 font-bold">
                    <span>{al.title}</span>
                    {al.metric && (
                      <span className="font-mono text-[10px] text-[#F59E0B] shrink-0">
                        {al.metric}
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-[#A8A095]">{al.detail}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    if (card.type === "VIP_RETENTION") {
      return (
        <div className="mt-2.5 rounded-xl border border-white/10 bg-[#12100E] p-3 space-y-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#F59E0B]">
            Clients VIP inactifs (+{card.data.inactiveDays}j)
          </div>
          <div className="space-y-2">
            {card.data.customers.slice(0, 4).map((c, i) => (
              <div
                key={i}
                className="rounded-lg border border-white/5 bg-[#1A1715] p-2 text-[11px] space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-white">{c.name}</span>
                  <span className="text-[10px] text-[#A8A095]">
                    {c.visits} visite{c.visits > 1 ? "s" : ""}
                    {c.lastDish ? ` · ${c.lastDish}` : ""}
                  </span>
                </div>
                <a
                  href={buildWhatsAppUrl(c.phone, c.draftMessage)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600/20 border border-emerald-500/40 px-2.5 py-1 text-[10px] font-extrabold text-emerald-300 hover:bg-emerald-600/30"
                >
                  <MessageCircle className="h-3 w-3" />
                  Relancer sur WhatsApp
                </a>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (card.type === "CASH_CLOSE") {
      return (
        <div className="mt-2.5 rounded-xl border border-white/10 bg-[#12100E] p-3 space-y-2 text-[11px]">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-400">
            <TrendingUp className="h-3.5 w-3.5" />
            Synthèse Caisse ({card.data.periodDays}j)
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg bg-[#1A1715] p-2">
              <span className="text-[10px] text-[#A8A095] block">Sur place</span>
              <span className="font-mono font-bold text-white">
                {formatDZD(card.data.dineInDZD)}
              </span>
            </div>
            <div className="rounded-lg bg-[#1A1715] p-2">
              <span className="text-[10px] text-[#F59E0B] block">
                Click &amp; Collect
              </span>
              <span className="font-mono font-bold text-[#F59E0B]">
                {formatDZD(card.data.takeawayDZD)}
              </span>
            </div>
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#EA580C] px-4 py-3 text-xs font-extrabold text-[#0F0E0D] shadow-2xl shadow-amber-500/30 transition hover:brightness-110 cursor-pointer print:hidden"
      >
        <Sparkles className="h-4 w-4" />
        <span>Parle à ta Caisse</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-end bg-black/60 backdrop-blur-sm print:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Copilot Patron GoResto"
        >
          <div className="flex h-[85vh] sm:h-full w-full max-w-md flex-col border-l border-white/10 bg-[#0F0E0D] text-[#F6F2EB] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 bg-[#1A1715] px-5 py-4">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#F59E0B]" />
                <div>
                  <h2 className="text-sm font-extrabold">Copilot Patron IA</h2>
                  <p className="text-[11px] text-[#A8A095]">
                    Analyses &amp; Actions 1-clic · {restaurantName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full p-1.5 text-[#A8A095] hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    m.role === "user"
                      ? "ml-auto bg-gradient-to-r from-[#F59E0B] to-[#EA580C] font-bold text-[#0F0E0D]"
                      : "border border-white/10 bg-[#1A1715] text-[#F6F2EB]"
                  }`}
                >
                  <p>{m.text}</p>
                  {m.card && renderCard(m.card)}
                  {m.suggestedActions && m.suggestedActions.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5 pt-2 border-t border-white/10">
                      {m.suggestedActions.map((act) => {
                        const doneMsg = completedActions[act.id];
                        const isRunning = runningActionId === act.id;
                        return (
                          <button
                            key={act.id}
                            type="button"
                            disabled={isRunning || Boolean(doneMsg)}
                            onClick={() => handleAction(act)}
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[10px] font-extrabold transition cursor-pointer ${
                              doneMsg
                                ? "bg-emerald-500/20 border border-emerald-500/40 text-emerald-300"
                                : "bg-[#F59E0B]/15 border border-[#F59E0B]/40 text-[#F59E0B] hover:bg-[#F59E0B]/25"
                            }`}
                          >
                            {isRunning ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : doneMsg ? (
                              <CheckCircle2 className="h-3 w-3" />
                            ) : (
                              <Zap className="h-3 w-3" />
                            )}
                            <span>{doneMsg || act.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}

              {loading && (
                <div className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-[#1A1715] px-3.5 py-2 text-xs text-[#A8A095]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F59E0B]" />
                  <span>Analyse de votre caisse…</span>
                </div>
              )}
            </div>

            <div className="border-t border-white/10 bg-[#1A1715] p-3 space-y-2.5">
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                {SUGGESTED_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => sendQuestion(q)}
                    className="shrink-0 rounded-full border border-white/10 bg-[#12100E] px-3 py-1 text-[11px] text-[#A8A095] hover:border-amber-500/40 hover:text-[#F59E0B]"
                  >
                    {q}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendQuestion(input);
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Posez une question à votre caisse…"
                  className="flex-1 rounded-xl border border-white/10 bg-[#12100E] px-3 py-2 text-xs text-[#F6F2EB] placeholder:text-[#A8A095]/50 focus:border-[#F59E0B] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={loading || !input.trim()}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#EA580C] text-[#0F0E0D] disabled:opacity-40"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

import { z } from "zod";

export class AiServiceError extends Error {
  public readonly code: "MISSING_API_KEY" | "TIMEOUT" | "UPSTREAM_ERROR" | "INVALID_OUTPUT";

  constructor(
    code: "MISSING_API_KEY" | "TIMEOUT" | "UPSTREAM_ERROR" | "INVALID_OUTPUT",
    message: string
  ) {
    super(message);
    this.name = "AiServiceError";
    this.code = code;
  }
}

export interface GeminiInlinePart {
  inlineData: {
    mimeType: string;
    data: string;
  };
}

export type GeminiContentPart = { text: string } | GeminiInlinePart;

export async function callGeminiStructured<T>(params: {
  systemPrompt: string;
  parts: GeminiContentPart[];
  schema: z.ZodType<T>;
  timeoutMs?: number;
  model?: string;
}): Promise<T> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new AiServiceError(
      "MISSING_API_KEY",
      "Clé GEMINI_API_KEY non configurée sur le serveur."
    );
  }

  const model = params.model || process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
  const timeoutMs = params.timeoutMs ?? 25_000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: params.systemPrompt }] },
          contents: [{ role: "user", parts: params.parts }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.2,
          },
        }),
      }
    );

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new AiServiceError(
        "UPSTREAM_ERROR",
        `Erreur API IA (${res.status}): ${errText.slice(0, 200)}`
      );
    }

    const payload = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new AiServiceError("INVALID_OUTPUT", "Réponse vide du modèle IA.");
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawText);
    } catch {
      throw new AiServiceError("INVALID_OUTPUT", "JSON invalide retourné par l'IA.");
    }

    const validated = params.schema.safeParse(parsedJson);
    if (!validated.success) {
      throw new AiServiceError(
        "INVALID_OUTPUT",
        `Sortie IA non conforme au schéma: ${validated.error.issues[0]?.message ?? "inconnu"}`
      );
    }

    return validated.data;
  } catch (err) {
    if (err instanceof AiServiceError) throw err;
    if (err instanceof Error && err.name === "AbortError") {
      throw new AiServiceError(
        "TIMEOUT",
        "Le service IA a mis trop de temps à répondre. Veuillez réessayer."
      );
    }
    throw new AiServiceError(
      "UPSTREAM_ERROR",
      err instanceof Error ? err.message : "Erreur inconnue du service IA."
    );
  } finally {
    clearTimeout(timer);
  }
}

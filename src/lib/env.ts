import { z } from "zod";

const isProd = process.env.NODE_ENV === "production";

function isLocalDatabaseUrl(url: string): boolean {
  return (
    url.includes("localhost") ||
    url.includes("127.0.0.1") ||
    url.includes("::1")
  );
}

function hasSslEnabled(url: string): boolean {
  const lower = url.toLowerCase();
  return (
    lower.includes("sslmode=require") ||
    lower.includes("sslmode=verify-full") ||
    lower.includes("sslmode=verify-ca") ||
    lower.includes("ssl=true")
  );
}

const EnvSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    DATABASE_URL: z
      .string()
      .min(1, "DATABASE_URL est obligatoire.")
      .refine(
        (url) => url.startsWith("postgresql://") || url.startsWith("postgres://"),
        "DATABASE_URL doit être une URL PostgreSQL valide."
      )
      .refine(
        (url) => !isProd || isLocalDatabaseUrl(url) || hasSslEnabled(url),
        "DATABASE_URL doit imposer SSL (sslmode=require) en production."
      ),
    DIRECT_URL: z.string().optional(),
    AUTH_SECRET: z
      .string()
      .min(1, "AUTH_SECRET est obligatoire.")
      .refine(
        (secret) => !isProd || secret.length >= 32,
        "AUTH_SECRET doit contenir au moins 32 caractères en production."
      ),
    AUTH_URL: z.string().url().optional(),
    NEXT_PUBLIC_APP_URL: z.string().url().optional(),
    SUPABASE_URL: z
      .string()
      .url("SUPABASE_URL doit être une URL valide.")
      .optional()
      .refine(
        (url) => !isProd || Boolean(url && url.trim().length > 0),
        "SUPABASE_URL est obligatoire en production."
      ),
    SUPABASE_SERVICE_ROLE_KEY: z
      .string()
      .optional()
      .refine(
        (key) => !isProd || Boolean(key && key.trim().length > 0),
        "SUPABASE_SERVICE_ROLE_KEY est obligatoire en production."
      ),
    GEMINI_API_KEY: z.string().optional(),
    OPENAI_API_KEY: z.string().optional(),
  })
  .passthrough();

export type ValidatedEnv = z.infer<typeof EnvSchema>;

let cachedEnv: ValidatedEnv | null = null;

/**
 * Valide et retourne les variables d'environnement durcies.
 * En production, interrompt immédiatement le processus si un secret est faible ou si SSL manque.
 */
export function getValidatedEnv(): ValidatedEnv {
  if (cachedEnv) return cachedEnv;

  const parsed = EnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join(" | ");
    throw new Error(`[SECURITY_ENV_FAILURE] Configuration invalide: ${details}`);
  }

  if (!isProd && parsed.data.AUTH_SECRET.length < 32) {
    console.warn(
      "[SECURITY_ENV_WARN] AUTH_SECRET fait moins de 32 caractères (bloqué en production)."
    );
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}

/**
 * Masque tout secret potentiel (URLs PostgreSQL, tokens Bearer/Gemini/OpenAI, hashes bcrypt)
 * avant écriture dans les logs ou réponses d'erreur.
 */
export function maskSensitiveText(input: string): string {
  return input
    .replace(/postgres(?:ql)?:\/\/[^\s"']+/gi, "postgresql://[REDACTED]")
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, "Bearer [REDACTED]")
    .replace(/\b(?:AIza|AQ\.|sk-)[A-Za-z0-9\-_]{12,}/g, "[REDACTED_KEY]")
    .replace(/\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}/g, "[REDACTED_HASH]");
}

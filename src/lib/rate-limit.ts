export interface RateLimitConfig {
  /** Nombre maximal de requêtes autorisées dans la fenêtre. */
  limit: number;
  /** Durée de la fenêtre glissante en millisecondes. */
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
}

export const RATE_LIMITS = {
  /** Auth (/login, /register) : max 5 tentatives par IP par 15 minutes */
  AUTH: { limit: 5, windowMs: 15 * 60 * 1000 },
  /** Réservations : max 3 réservations par IP / téléphone par heure */
  RESERVATION: { limit: 3, windowMs: 60 * 60 * 1000 },
  /** Mutations API sensibles : max 60 requêtes par minute */
  API_MUTATION: { limit: 60, windowMs: 60 * 1000 },
  /** Mutations POS / KDS : max 120 requêtes par minute par session */
  POS_MUTATION: { limit: 120, windowMs: 60 * 1000 },
} as const satisfies Record<string, RateLimitConfig>;

interface SlidingBucket {
  timestamps: number[];
  expiresAt: number;
}

const globalForRateLimit = globalThis as unknown as {
  __gorestoRateLimitStore?: Map<string, SlidingBucket>;
  __gorestoRateLimitLastPrune?: number;
};

function getStore(): Map<string, SlidingBucket> {
  if (!globalForRateLimit.__gorestoRateLimitStore) {
    globalForRateLimit.__gorestoRateLimitStore = new Map();
  }
  return globalForRateLimit.__gorestoRateLimitStore;
}

function pruneExpiredBuckets(now: number) {
  const lastPrune = globalForRateLimit.__gorestoRateLimitLastPrune ?? 0;
  if (now - lastPrune < 60_000) return;
  globalForRateLimit.__gorestoRateLimitLastPrune = now;

  const store = getStore();
  for (const [key, bucket] of store.entries()) {
    if (bucket.expiresAt <= now) {
      store.delete(key);
    }
  }
}

/**
 * Évalue une clé (IP, téléphone, userId) selon une fenêtre glissante exacte.
 */
export function checkRateLimit(
  key: string,
  config: RateLimitConfig
): RateLimitResult {
  const now = Date.now();
  pruneExpiredBuckets(now);

  const store = getStore();
  const windowStart = now - config.windowMs;
  const existing = store.get(key);

  const activeTimestamps = existing
    ? existing.timestamps.filter((ts) => ts > windowStart)
    : [];

  if (activeTimestamps.length >= config.limit) {
    const oldestActive = activeTimestamps[0] ?? now;
    const resetAt = oldestActive + config.windowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil((resetAt - now) / 1000));

    store.set(key, {
      timestamps: activeTimestamps,
      expiresAt: resetAt,
    });

    return {
      allowed: false,
      limit: config.limit,
      remaining: 0,
      resetAt,
      retryAfterSeconds,
    };
  }

  activeTimestamps.push(now);
  const resetAt = (activeTimestamps[0] ?? now) + config.windowMs;
  store.set(key, {
    timestamps: activeTimestamps,
    expiresAt: resetAt,
  });

  return {
    allowed: true,
    limit: config.limit,
    remaining: Math.max(0, config.limit - activeTimestamps.length),
    resetAt,
    retryAfterSeconds: 0,
  };
}

/**
 * Construit les en-têtes HTTP standards de limitation de débit (429 / Retry-After).
 */
export function buildRateLimitHeaders(
  result: RateLimitResult
): Record<string, string> {
  const headers: Record<string, string> = {
    "X-RateLimit-Limit": String(result.limit),
    "X-RateLimit-Remaining": String(result.remaining),
    "X-RateLimit-Reset": String(Math.ceil(result.resetAt / 1000)),
  };
  if (!result.allowed) {
    headers["Retry-After"] = String(result.retryAfterSeconds);
  }
  return headers;
}

import test from "node:test";
import assert from "node:assert/strict";
import { maskSensitiveText } from "../env";
import { checkRateLimit, buildRateLimitHeaders } from "../rate-limit";
import {
  sanitizeText,
  generateGuestAccessToken,
  verifyGuestAccessToken,
  signHmacPayload,
  verifyHmacSignature,
  isSafeInternalRedirect,
} from "../security-guards";

test("maskSensitiveText redacts database URLs, API keys, and bcrypt hashes", () => {
  const raw =
    "Err postgresql://postgres:supersecret@db.supabase.co:5432/postgres key=AIzaSyTestKey1234567890 hash=$2b$12$abcdefghijklmnopqrstuvwxyz012345678901234567890123456";
  const masked = maskSensitiveText(raw);
  assert.equal(masked.includes("supersecret"), false);
  assert.equal(masked.includes("AIzaSyTestKey"), false);
  assert.equal(masked.includes("$2b$12$"), false);
  assert.ok(masked.includes("postgresql://[REDACTED]"));
  assert.ok(masked.includes("[REDACTED_KEY]"));
  assert.ok(masked.includes("[REDACTED_HASH]"));
});

test("checkRateLimit enforces sliding window and emits Retry-After headers", () => {
  const key = `test-rl-${Date.now()}`;
  const cfg = { limit: 2, windowMs: 60_000 };

  const r1 = checkRateLimit(key, cfg);
  assert.equal(r1.allowed, true);
  assert.equal(r1.remaining, 1);

  const r2 = checkRateLimit(key, cfg);
  assert.equal(r2.allowed, true);
  assert.equal(r2.remaining, 0);

  const r3 = checkRateLimit(key, cfg);
  assert.equal(r3.allowed, false);
  assert.ok(r3.retryAfterSeconds >= 1);

  const hdrs = buildRateLimitHeaders(r3);
  assert.equal(hdrs["X-RateLimit-Remaining"], "0");
  assert.ok(Number(hdrs["Retry-After"]) >= 1);
});

test("sanitizeText strips XSS vectors while keeping normal text", () => {
  assert.equal(
    sanitizeText('<script>alert("xss")</script>Table Terrasse <b>4</b>'),
    'alert("xss")Table Terrasse 4'
  );
  assert.equal(sanitizeText("javascript:alert(1)"), "alert(1)");
});

test("guest access tokens and HMAC signatures verify in constant time", () => {
  const { rawToken, tokenHash } = generateGuestAccessToken();
  assert.equal(rawToken.length, 64);
  assert.equal(verifyGuestAccessToken(rawToken, tokenHash), true);
  assert.equal(verifyGuestAccessToken("0".repeat(64), tokenHash), false);

  const payload = "casbah-lounge:table-4:2026-11-30";
  const sig = signHmacPayload(payload, "test-secret-32-chars-minimum-1234");
  assert.equal(
    verifyHmacSignature(payload, sig, "test-secret-32-chars-minimum-1234"),
    true
  );
  assert.equal(
    verifyHmacSignature(`${payload}-tampered`, sig, "test-secret-32-chars-minimum-1234"),
    false
  );
});

test("isSafeInternalRedirect blocks open redirects", () => {
  assert.equal(isSafeInternalRedirect("/pro/reservations"), true);
  assert.equal(isSafeInternalRedirect("/account?tab=1"), true);
  assert.equal(isSafeInternalRedirect("https://evil.com"), false);
  assert.equal(isSafeInternalRedirect("//evil.com"), false);
  assert.equal(isSafeInternalRedirect("/\\evil.com"), false);
  assert.equal(isSafeInternalRedirect(null), false);
});

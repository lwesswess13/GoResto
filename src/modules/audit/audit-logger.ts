import crypto from "crypto";
import prisma from "@/lib/prisma";
import { AuditAction, Prisma } from "@prisma/client";
import { maskSensitiveText } from "@/lib/env";

export interface AuditLogInput {
  action: AuditAction;
  actorId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  resourceId?: string | null;
  metadata?: Record<string, unknown>;
}

/**
 * Anonymise irréversiblement une adresse IP avec SHA-256 salé (conformité RGPD / Loi 18-07).
 */
export function hashIpAddress(ip: string): string {
  const salt = process.env.AUTH_SECRET || "goresto-audit-fallback-salt";
  return crypto
    .createHmac("sha256", salt)
    .update(ip.trim())
    .digest("hex")
    .slice(0, 32);
}

function sanitizeMetadata(
  metadata?: Record<string, unknown>
): Prisma.InputJsonValue | undefined {
  if (!metadata) return undefined;
  try {
    const serialized = JSON.stringify(metadata);
    const scrubbed = maskSensitiveText(serialized);
    return JSON.parse(scrubbed) as Prisma.InputJsonValue;
  } catch {
    return undefined;
  }
}

/**
 * Enregistre un événement forensique immuable dans `audit_logs` (append-only).
 * Ne lève jamais d'exception bloquante pour ne pas interrompre le flux applicatif.
 */
export async function logAuditEvent(input: AuditLogInput): Promise<void> {
  try {
    const cleanIp = input.ipAddress?.trim();
    const ipHash = cleanIp ? hashIpAddress(cleanIp) : null;
    const cleanUa = input.userAgent
      ? maskSensitiveText(input.userAgent).slice(0, 250)
      : null;

    await prisma.auditLog.create({
      data: {
        action: input.action,
        actorId: input.actorId ?? null,
        ipHash,
        userAgent: cleanUa,
        resourceId: input.resourceId ?? null,
        metadata: sanitizeMetadata(input.metadata),
      },
    });
  } catch (error) {
    console.error(
      "[AUDIT_LOGGER_ERROR]",
      error instanceof Error ? maskSensitiveText(error.message) : "Unknown error"
    );
  }
}

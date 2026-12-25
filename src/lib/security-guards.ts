import crypto from "crypto";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { TenantPermission, TenantContext } from "@/lib/rbac";
import { logAuditEvent } from "@/modules/audit/audit-logger";
import { MemberRole, UserRole } from "@prisma/client";

const ROLE_DEFAULT_PERMISSIONS: Record<
  MemberRole,
  Record<TenantPermission, boolean>
> = {
  OWNER: {
    view_finances: true,
    manage_menu: true,
    manage_photos: true,
    manage_tables: true,
    manage_staff: true,
    operate_pos: true,
    operate_kds: true,
    process_refunds: true,
    manage_inventory: true,
  },
  MANAGER: {
    view_finances: true,
    manage_menu: true,
    manage_photos: true,
    manage_tables: true,
    manage_staff: true,
    operate_pos: true,
    operate_kds: true,
    process_refunds: true,
    manage_inventory: true,
  },
  CASHIER: {
    view_finances: true,
    manage_menu: false,
    manage_photos: false,
    manage_tables: false,
    manage_staff: false,
    operate_pos: true,
    operate_kds: false,
    process_refunds: false,
    manage_inventory: false,
  },
  SERVER: {
    view_finances: false,
    manage_menu: false,
    manage_photos: false,
    manage_tables: true,
    manage_staff: false,
    operate_pos: true,
    operate_kds: false,
    process_refunds: false,
    manage_inventory: false,
  },
  KITCHEN: {
    view_finances: false,
    manage_menu: true,
    manage_photos: false,
    manage_tables: false,
    manage_staff: false,
    operate_pos: false,
    operate_kds: true,
    process_refunds: false,
    manage_inventory: true,
  },
  STAFF: {
    view_finances: false,
    manage_menu: false,
    manage_photos: false,
    manage_tables: true,
    manage_staff: false,
    operate_pos: true,
    operate_kds: false,
    process_refunds: false,
    manage_inventory: false,
  },
  WAITER: {
    view_finances: false,
    manage_menu: false,
    manage_photos: false,
    manage_tables: true,
    manage_staff: false,
    operate_pos: true,
    operate_kds: false,
    process_refunds: false,
    manage_inventory: false,
  },
};

export async function getRequestMeta(): Promise<{
  ipAddress: string;
  userAgent: string | null;
}> {
  try {
    const hdrs = await headers();
    const vercelIp = hdrs.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
    const cfIp = hdrs.get("cf-connecting-ip")?.trim();
    const realIp = hdrs.get("x-real-ip")?.trim();
    const forwarded = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim();
    const ipAddress = vercelIp || cfIp || realIp || forwarded || "unknown";
    const userAgent = hdrs.get("user-agent");
    return { ipAddress, userAgent };
  } catch {
    return { ipAddress: "unknown", userAgent: null };
  }
}

/**
 * Garde Zero-Trust multi-tenant :
 * Vérifie l'appartenance réelle en base, valide les flags granulaires, et journalise
 * toute tentative d'accès croisé ou non autorisé dans `audit_logs`.
 */
export async function assertTenantAccess(
  targetRestaurantId: string,
  requiredPermission?: TenantPermission
): Promise<TenantContext> {
  const session = await auth();
  const meta = await getRequestMeta();

  if (!session?.user?.id) {
    await logAuditEvent({
      action: "TENANT_ACCESS_DENIED",
      actorId: null,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      resourceId: targetRestaurantId,
      metadata: { reason: "UNAUTHENTICATED", requiredPermission },
    });
    throw new Error("Authentification requise.");
  }

  const userId = session.user.id;
  const userRole = session.user.role as UserRole;

  if (userRole === "SUPER_ADMIN" || userRole === "ADMIN") {
    return {
      userId,
      userRole,
      restaurantId: targetRestaurantId,
      memberRole: "SUPER_ADMIN",
      permissions: ROLE_DEFAULT_PERMISSIONS.OWNER,
    };
  }

  const membership = await prisma.restaurantMember.findUnique({
    where: {
      restaurantId_userId: {
        restaurantId: targetRestaurantId,
        userId,
      },
    },
  });

  if (!membership) {
    await logAuditEvent({
      action: "TENANT_ACCESS_DENIED",
      actorId: userId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      resourceId: targetRestaurantId,
      metadata: { reason: "NOT_A_MEMBER", requiredPermission },
    });
    throw new Error("Accès refusé : vous n'êtes pas rattaché à cet établissement.");
  }

  const defaults = ROLE_DEFAULT_PERMISSIONS[membership.role];
  const permissions: Record<TenantPermission, boolean> = {
    view_finances: membership.canViewFinances || defaults.view_finances,
    manage_menu: membership.canManageMenu || defaults.manage_menu,
    manage_photos: membership.canManagePhotos || defaults.manage_photos,
    manage_tables: membership.canManageTables || defaults.manage_tables,
    manage_staff: membership.canManageStaff || defaults.manage_staff,
    operate_pos: membership.canOperatePOS || defaults.operate_pos,
    operate_kds: membership.canOperateKDS || defaults.operate_kds,
    process_refunds: membership.canProcessRefunds || defaults.process_refunds,
    manage_inventory: membership.canManageInventory || defaults.manage_inventory,
  };

  if (requiredPermission && !permissions[requiredPermission]) {
    await logAuditEvent({
      action: "TENANT_ACCESS_DENIED",
      actorId: userId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      resourceId: targetRestaurantId,
      metadata: {
        reason: "INSUFFICIENT_PERMISSION",
        memberRole: membership.role,
        requiredPermission,
      },
    });
    throw new Error(
      `Permission refusée (${requiredPermission}) pour votre rôle (${membership.role}).`
    );
  }

  return {
    userId,
    userRole,
    restaurantId: targetRestaurantId,
    memberRole: membership.role,
    permissions,
  };
}

/**
 * Assainit une chaîne utilisateur contre toute injection XSS stockée.
 */
export function sanitizeText(input: string, maxLength = 500): string {
  return input
    .replace(/<[^>]*>?/gm, "")
    .replace(/javascript\s*:/gi, "")
    .replace(/data\s*:\s*text\/html/gi, "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, maxLength);
}

/**
 * Génère un jeton d'accès invité à haute entropie (256 bits) et son condensat SHA-256 pour la base.
 */
export function generateGuestAccessToken(): {
  rawToken: string;
  tokenHash: string;
} {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  return { rawToken, tokenHash };
}

/**
 * Vérifie un jeton invité en temps constant contre son condensat SHA-256 stocké en base.
 */
export function verifyGuestAccessToken(
  rawToken: string,
  storedHash: string
): boolean {
  if (!rawToken || !storedHash) return false;
  const computedHash = crypto
    .createHash("sha256")
    .update(rawToken.trim())
    .digest("hex");
  const a = Buffer.from(computedHash, "hex");
  const b = Buffer.from(storedHash, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function getHmacSecret(customSecret?: string): string {
  const secret = customSecret || process.env.AUTH_SECRET?.trim();
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "[SECURITY_CONFIG_ERROR] AUTH_SECRET est obligatoire en production pour la signature HMAC."
      );
    }
    return "goresto-dev-hmac-secret-do-not-use-in-prod";
  }
  return secret;
}

/**
 * Signe un payload (ex: QR code de table, lien temporaire d'annulation) par HMAC-SHA256.
 */
export function signHmacPayload(payload: string, customSecret?: string): string {
  return crypto
    .createHmac("sha256", getHmacSecret(customSecret))
    .update(payload)
    .digest("hex");
}

/**
 * Vérifie une signature HMAC-SHA256 en temps constant.
 */
export function verifyHmacSignature(
  payload: string,
  signature: string,
  customSecret?: string
): boolean {
  if (!payload || !signature) return false;
  const expected = signHmacPayload(payload, customSecret);
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature.trim(), "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Génère un jeton HMAC-SHA256 à durée limitée pour autoriser le téléversement
 * de pièces KYB depuis le formulaire public d'inscription partenaire.
 */
export function createKybUploadToken(ttlMs = 2 * 60 * 60 * 1000): string {
  const expiresAt = Date.now() + ttlMs;
  const payload = `kyb:${expiresAt}`;
  const sig = signHmacPayload(payload);
  return `${expiresAt}.${sig}`;
}

/**
 * Vérifie un jeton temporaire de téléversement KYB.
 */
export function verifyKybUploadToken(
  token: string | null | undefined
): boolean {
  if (!token) return false;
  const parts = token.trim().split(".");
  if (parts.length !== 2) return false;
  const [expiresAtStr, signature] = parts;
  const expiresAt = Number(expiresAtStr);
  if (!Number.isFinite(expiresAt) || Date.now() > expiresAt) {
    return false;
  }
  return verifyHmacSignature(`kyb:${expiresAtStr}`, signature);
}

/**
 * Valide qu'une URL de redirection est strictement interne (anti Open Redirect).
 */
export function isSafeInternalRedirect(target: string | null | undefined): boolean {
  if (!target) return false;
  const trimmed = target.trim();
  if (!trimmed.startsWith("/")) return false;
  if (trimmed.startsWith("//") || trimmed.startsWith("/\\")) return false;
  if (trimmed.includes("\r") || trimmed.includes("\n")) return false;
  return true;
}

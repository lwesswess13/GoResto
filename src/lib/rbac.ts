import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { MemberRole, UserRole } from "@prisma/client";

export type TenantPermission =
  | "view_finances"
  | "manage_menu"
  | "manage_photos"
  | "manage_tables"
  | "manage_staff"
  | "operate_pos"
  | "operate_kds"
  | "process_refunds"
  | "manage_inventory";

export interface TenantContext {
  userId: string;
  userRole: UserRole;
  restaurantId: string;
  memberRole: MemberRole | "SUPER_ADMIN";
  permissions: Record<TenantPermission, boolean>;
}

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
  KITCHEN: {
    view_finances: false,
    manage_menu: false,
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
    manage_tables: false,
    manage_staff: false,
    operate_pos: true,
    operate_kds: true,
    process_refunds: false,
    manage_inventory: false,
  },
};

export async function requireTenantAccess(
  restaurantId: string,
  requiredPermission?: TenantPermission
): Promise<TenantContext> {
  if (!restaurantId || typeof restaurantId !== "string") {
    throw new Error("Identifiant d'établissement invalide.");
  }

  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("Non authentifié.");
  }

  const userRole = session.user.role;

  if (userRole === "SUPER_ADMIN" || userRole === "ADMIN") {
    return {
      userId: session.user.id,
      userRole,
      restaurantId,
      memberRole: "SUPER_ADMIN",
      permissions: ROLE_DEFAULT_PERMISSIONS.OWNER,
    };
  }

  const member = await prisma.restaurantMember.findUnique({
    where: {
      restaurantId_userId: {
        restaurantId,
        userId: session.user.id,
      },
    },
  });

  if (!member) {
    throw new Error("Accès refusé : isolation multi-tenant violée.");
  }

  const base = ROLE_DEFAULT_PERMISSIONS[member.role];
  const permissions: Record<TenantPermission, boolean> = {
    view_finances: base.view_finances || member.canViewFinances,
    manage_menu: base.manage_menu || member.canManageMenu,
    manage_photos: base.manage_photos || member.canManagePhotos,
    manage_tables: base.manage_tables || member.canManageTables,
    manage_staff: base.manage_staff || member.canManageStaff,
    operate_pos: base.operate_pos || member.canOperatePOS,
    operate_kds: base.operate_kds || member.canOperateKDS,
    process_refunds: base.process_refunds || member.canProcessRefunds,
    manage_inventory: base.manage_inventory || member.canManageInventory,
  };

  if (requiredPermission && !permissions[requiredPermission]) {
    throw new Error(
      `Permission insuffisante : "${requiredPermission}" requise.`
    );
  }

  return {
    userId: session.user.id,
    userRole,
    restaurantId,
    memberRole: member.role,
    permissions,
  };
}

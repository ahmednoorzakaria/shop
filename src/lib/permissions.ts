import { UserRole } from "@prisma/client";

export const PERMISSIONS = {
  MANAGE_USERS: [UserRole.ADMIN],
  MANAGE_INVENTORY: [UserRole.ADMIN, UserRole.MANAGER, UserRole.STOREKEEPER],
  MANAGE_SHOP: [UserRole.ADMIN, UserRole.MANAGER, UserRole.STOREKEEPER],
  CREATE_ORDERS: [UserRole.ADMIN, UserRole.MANAGER, UserRole.SALESPERSON],
  VIEW_REPORTS: [UserRole.ADMIN, UserRole.MANAGER],
  MANAGE_CUSTOMERS: [UserRole.ADMIN, UserRole.MANAGER, UserRole.SALESPERSON],
  USE_WHATSAPP: [UserRole.ADMIN, UserRole.MANAGER, UserRole.SALESPERSON],
  VIEW_DASHBOARD: [
    UserRole.ADMIN,
    UserRole.MANAGER,
    UserRole.SALESPERSON,
    UserRole.STOREKEEPER,
  ],
  MANAGE_SETTINGS: [UserRole.ADMIN],
} as const;

export type Permission = keyof typeof PERMISSIONS;

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return (PERMISSIONS[permission] as readonly UserRole[]).includes(role);
}

export function canAccessRoute(role: UserRole, path: string): boolean {
  const routePermissions: Record<string, Permission> = {
    "/users": "MANAGE_USERS",
    "/inventory": "MANAGE_INVENTORY",
    "/shop": "MANAGE_SHOP",
    "/orders": "CREATE_ORDERS",
    "/reports": "VIEW_REPORTS",
    "/customers": "MANAGE_CUSTOMERS",
    "/whatsapp": "USE_WHATSAPP",
    "/settings": "MANAGE_SETTINGS",
  };

  for (const [route, permission] of Object.entries(routePermissions)) {
    if (path.startsWith(route)) {
      return hasPermission(role, permission);
    }
  }

  return hasPermission(role, "VIEW_DASHBOARD");
}

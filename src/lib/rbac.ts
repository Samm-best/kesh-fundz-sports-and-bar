import type { SessionUser } from "@/lib/auth";

export type UserRole = SessionUser["role"];

export type Permission =
  | "dashboard:view"
  | "dashboard:profit"
  | "pos:create_sale"
  | "pos:apply_discount"
  | "sales:view_all"
  | "sales:view_own"
  | "sales:reverse"
  | "products:view"
  | "products:view_cost"
  | "products:write"
  | "inventory:view"
  | "stock:manage"
  | "expenses:view"
  | "expenses:write"
  | "expenses:delete"
  | "customers:view"
  | "customers:write"
  | "suppliers:view"
  | "suppliers:write"
  | "reports:view"
  | "reports:export"
  | "staff:view"
  | "staff:manage"
  | "settings:view"
  | "settings:write"
  | "audit:view"
  | "profile:view";

const ROLE_PERMISSIONS: Record<UserRole, ReadonlySet<Permission>> = {
  super_admin: new Set<Permission>([
    "dashboard:view",
    "dashboard:profit",
    "pos:create_sale",
    "pos:apply_discount",
    "sales:view_all",
    "sales:view_own",
    "sales:reverse",
    "products:view",
    "products:view_cost",
    "products:write",
    "inventory:view",
    "stock:manage",
    "expenses:view",
    "expenses:write",
    "expenses:delete",
    "customers:view",
    "customers:write",
    "suppliers:view",
    "suppliers:write",
    "reports:view",
    "reports:export",
    "staff:view",
    "staff:manage",
    "settings:view",
    "settings:write",
    "audit:view",
    "profile:view",
  ]),
  manager: new Set<Permission>([
    "dashboard:view",
    "dashboard:profit",
    "pos:create_sale",
    "pos:apply_discount",
    "sales:view_all",
    "sales:view_own",
    "sales:reverse",
    "products:view",
    "products:view_cost",
    "products:write",
    "inventory:view",
    "stock:manage",
    "expenses:view",
    "expenses:write",
    "customers:view",
    "customers:write",
    "suppliers:view",
    "suppliers:write",
    "reports:view",
    "reports:export",
    "staff:view",
    "profile:view",
  ]),
  cashier: new Set<Permission>([
    "dashboard:view",
    "pos:create_sale",
    "sales:view_own",
    "products:view",
    "customers:view",
    "customers:write",
    "profile:view",
  ]),
};

export function hasPermission(user: SessionUser | null | undefined, permission: Permission): boolean {
  if (!user) return false;
  return ROLE_PERMISSIONS[user.role]?.has(permission) ?? false;
}

export function canSeeFinancialCosts(user: SessionUser | null | undefined): boolean {
  return hasPermission(user, "products:view_cost");
}

export function roleLabel(role: UserRole): string {
  switch (role) {
    case "super_admin":
      return "Super Admin";
    case "manager":
      return "Manager";
    case "cashier":
      return "Cashier";
  }
}

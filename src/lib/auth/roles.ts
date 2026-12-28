import type { PlatformRole } from "@/config/navigation";

export const OFFICIAL_ROLES = [
  "super_admin",
  "general_director",
  "academic_director",
  "admin_staff",
  "academic_coordinator",
  "teacher",
  "student",
  "parent",
] as const;

export type UserRole = (typeof OFFICIAL_ROLES)[number];

/**
 * Only non-privileged roles are ever permitted from public registration.
 * Privileged roles (super_admin, directors, staff, coordinators, teachers)
 * can ONLY be assigned through authorized server-side administrative workflows.
 */
export const PUBLIC_REGISTRATION_ROLES = ["student", "parent"] as const;
export type PublicRegistrationRole = (typeof PUBLIC_REGISTRATION_ROLES)[number];

export const ADMIN_PORTAL_ROLES: readonly UserRole[] = [
  "super_admin",
  "general_director",
  "academic_director",
  "admin_staff",
  "academic_coordinator",
] as const;

export const ACCOUNT_STATUSES = [
  "pending",
  "active",
  "suspended",
  "disabled",
] as const;

export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export function isValidRole(value: unknown): value is UserRole {
  return (
    typeof value === "string" &&
    (OFFICIAL_ROLES as readonly string[]).includes(value)
  );
}

export function isPublicRegistrationRole(
  value: unknown
): value is PublicRegistrationRole {
  return (
    typeof value === "string" &&
    (PUBLIC_REGISTRATION_ROLES as readonly string[]).includes(value)
  );
}

export function isAdminRole(role: UserRole): boolean {
  return ADMIN_PORTAL_ROLES.includes(role);
}

export function getPortalForRole(role: UserRole): PlatformRole {
  if (isAdminRole(role)) return "admin";
  if (role === "teacher") return "teacher";
  if (role === "parent") return "parent";
  return "student";
}

export function getDashboardPathForRole(role: UserRole): string {
  return `/${getPortalForRole(role)}`;
}

export function canRoleAccessPortal(
  role: UserRole,
  portal: PlatformRole
): boolean {
  if (role === "super_admin") return true;
  return getPortalForRole(role) === portal;
}

export function isAccountAccessible(status: AccountStatus): boolean {
  return status === "active" || status === "pending";
}

export const ROLE_LABELS: Record<UserRole, { en: string; es: string }> = {
  super_admin: { en: "Super Administrator", es: "Super Administrador" },
  general_director: { en: "General Director", es: "Director General" },
  academic_director: { en: "Academic Director", es: "Director Académico" },
  admin_staff: { en: "Administrative Staff", es: "Personal Administrativo" },
  academic_coordinator: {
    en: "Academic Coordinator",
    es: "Coordinador Académico",
  },
  teacher: { en: "Teacher", es: "Docente" },
  student: { en: "Student", es: "Estudiante" },
  parent: { en: "Parent / Guardian", es: "Padre / Tutor" },
};

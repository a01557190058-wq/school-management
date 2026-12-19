import type { UserRole } from "@prisma/client";

/**
 * Role-based access matrix for the admin area.
 * ADMIN: everything. TEACHER: day-to-day school operations (no deletions,
 * no import/export, no review decisions, no configuration/audit/settings).
 * GUARDIAN/STUDENT: no admin access (they use the public site + tracking).
 * Every permission must be checked server-side in pages AND actions —
 * hiding sidebar links is only UX.
 */
export type Permission =
  | "dashboard:view"
  | "students:view"
  | "students:create"
  | "students:edit"
  | "students:delete"
  | "students:import"
  | "students:export"
  | "applications:view"
  | "applications:review"
  | "applications:convert"
  | "grades:manage"
  | "classes:manage"
  | "years:manage"
  | "announcements:manage"
  | "audit:view"
  | "settings:manage";

const TEACHER_PERMISSIONS: ReadonlySet<Permission> = new Set<Permission>([
  "dashboard:view",
  "students:view",
  "students:create",
  "students:edit",
  "applications:view",
]);

export function hasPermission(
  user: { role: UserRole } | null | undefined,
  permission: Permission,
): boolean {
  if (!user) return false;
  if (user.role === "ADMIN") return true;
  if (user.role === "TEACHER") return TEACHER_PERMISSIONS.has(permission);
  return false;
}

export function isStaffRole(role: UserRole): boolean {
  return role === "ADMIN" || role === "TEACHER";
}

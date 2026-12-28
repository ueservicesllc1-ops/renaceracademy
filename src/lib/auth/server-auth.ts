import type { PlatformRole } from "@/config/navigation";
import type { UserDocument } from "@/lib/db/models";
import { getUserByUid } from "@/lib/db/repositories/users.repository";
import { getStudentById } from "@/lib/db/repositories/students.repository";
import { getParentByUserId } from "@/lib/db/repositories/parents.repository";
import { getTeacherByUserId } from "@/lib/db/repositories/teachers.repository";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp } from "@/lib/firebase/timestamps";
import { verifyServerSession } from "./session";
import {
  canRoleAccessPortal,
  getDashboardPathForRole,
  isAccountAccessible,
  type UserRole,
} from "./roles";
import { hasPermission, type Permission } from "./permissions";

export class AuthorizationError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(message: string, statusCode = 403, code = "FORBIDDEN") {
    super(message);
    this.name = "AuthorizationError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export async function getAuthenticatedUser(): Promise<UserDocument | null> {
  const session = await verifyServerSession();
  if (!session) return null;

  try {
    const profile = await getUserByUid(session.uid);
    if (!profile) return null;
    if (!profile.emailVerified) {
      const authUser = await getAdminAuth()
        .getUser(session.uid)
        .catch(() => null);
      if (authUser?.emailVerified) {
        profile.emailVerified = true;
        await getAdminDb()
          .collection(COLLECTIONS.users)
          .doc(session.uid)
          .update({ emailVerified: true, updatedAt: nowTimestamp() })
          .catch(() => undefined);
      }
    }
    return profile;
  } catch {
    return null;
  }
}

export async function getAuthenticatedUserRole(): Promise<UserRole | null> {
  const user = await getAuthenticatedUser();
  return user?.role ?? null;
}

export function checkUserPermission(
  user: UserDocument,
  permission: Permission
): boolean {
  if (!isAccountAccessible(user.accountStatus)) {
    return false;
  }
  return hasPermission(user.role, permission);
}

export async function requireAuth(): Promise<UserDocument> {
  const user = await getAuthenticatedUser();
  if (!user) {
    throw new AuthorizationError("Authentication required", 401, "UNAUTHENTICATED");
  }
  if (!isAccountAccessible(user.accountStatus)) {
    throw new AuthorizationError(
      `Account is ${user.accountStatus}`,
      403,
      `ACCOUNT_${user.accountStatus.toUpperCase()}`
    );
  }
  return user;
}

export async function requireRoles(
  allowedRoles: readonly UserRole[]
): Promise<UserDocument> {
  const user = await requireAuth();
  if (!allowedRoles.includes(user.role)) {
    throw new AuthorizationError(
      "Your role does not have access to this resource",
      403,
      "ROLE_FORBIDDEN"
    );
  }
  return user;
}

export async function requirePermission(
  permission: Permission
): Promise<UserDocument> {
  const user = await requireAuth();
  if (!checkUserPermission(user, permission)) {
    throw new AuthorizationError(
      `Missing required permission: ${permission}`,
      403,
      "PERMISSION_DENIED"
    );
  }
  return user;
}

export async function assertStudentOwnership(
  user: UserDocument,
  studentId: string
): Promise<void> {
  if (checkUserPermission(user, "students:read_all")) return;

  const student = await getStudentById(studentId);
  if (!student || student.userId !== user.uid) {
    throw new AuthorizationError(
      "You do not have access to this student record",
      403,
      "STUDENT_OWNERSHIP_DENIED"
    );
  }
}

export async function assertParentChildAccess(
  user: UserDocument,
  studentId: string
): Promise<void> {
  if (checkUserPermission(user, "students:read_all")) return;

  if (user.role !== "parent") {
    throw new AuthorizationError(
      "Parent role required for linked student access",
      403,
      "PARENT_ACCESS_DENIED"
    );
  }

  const parent = await getParentByUserId(user.uid);
  if (!parent || !parent.linkedStudentIds.includes(studentId)) {
    throw new AuthorizationError(
      "Student is not linked to this parent account",
      403,
      "PARENT_STUDENT_NOT_LINKED"
    );
  }
}

export async function assertTeacherStudentAccess(
  user: UserDocument,
  studentId: string
): Promise<void> {
  if (checkUserPermission(user, "students:read_all")) return;

  if (user.role !== "teacher") {
    throw new AuthorizationError(
      "Teacher role required for assigned student access",
      403,
      "TEACHER_ACCESS_DENIED"
    );
  }

  const [teacher, student] = await Promise.all([
    getTeacherByUserId(user.uid),
    getStudentById(studentId),
  ]);

  const linkedOnTeacher = Boolean(
    teacher && teacher.assignedStudentIds.includes(studentId)
  );
  const linkedOnStudent = Boolean(
    student && teacher && student.assignedTeacherIds.includes(teacher.id)
  );

  if (!linkedOnTeacher && !linkedOnStudent) {
    throw new AuthorizationError(
      "Teacher is not assigned to this student",
      403,
      "TEACHER_STUDENT_NOT_ASSIGNED"
    );
  }
}

export type PortalGuardResult =
  | { status: "authorized"; user: UserDocument }
  | { status: "unauthenticated" }
  | { status: "account_blocked"; user: UserDocument }
  | { status: "wrong_portal"; user: UserDocument; redirectTo: string };

export async function evaluatePortalAccess(
  portal: PlatformRole
): Promise<PortalGuardResult> {
  const user = await getAuthenticatedUser();
  if (!user) {
    return { status: "unauthenticated" };
  }

  if (!isAccountAccessible(user.accountStatus)) {
    return { status: "account_blocked", user };
  }

  if (!canRoleAccessPortal(user.role, portal)) {
    return {
      status: "wrong_portal",
      user,
      redirectTo: getDashboardPathForRole(user.role),
    };
  }

  return { status: "authorized", user };
}

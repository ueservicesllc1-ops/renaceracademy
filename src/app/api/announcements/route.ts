import { NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import { listAnnouncements } from "@/lib/db/repositories/communications.repository";
import { resolveUserAccessMemberships } from "@/lib/db/repositories/courses.repository";
import { canUserViewAnnouncement } from "@/lib/communications/comms-engine";

export async function GET() {
  try {
    const user = await requirePermission("announcements:read");
    const [all, memberships] = await Promise.all([
      listAnnouncements({ status: "published" }),
      resolveUserAccessMemberships(user),
    ]);

    const userProgramIds =
      user.role === "teacher"
        ? memberships.teacherAssignedProgramIds
        : memberships.enrolledProgramIds;

    const visible = all.filter((announcement) =>
      canUserViewAnnouncement({
        userRole: user.role,
        announcement,
        userProgramIds,
        userClassGroupIds: memberships.assignedClassGroupIds,
      })
    );

    return NextResponse.json({ items: visible });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to load announcements" }, { status: 500 });
  }
}

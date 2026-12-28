import { requirePermission } from "@/lib/auth/server-auth";
import { hasPermission } from "@/lib/auth/permissions";
import { LessonDetailClient } from "@/components/admin/LessonDetailClient";

export default async function AdminLessonDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("lessons:read");
  const { id } = await params;
  return (
    <LessonDetailClient
      lessonId={id}
      canWrite={hasPermission(user.role, "lessons:write")}
    />
  );
}

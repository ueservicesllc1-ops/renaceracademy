import { requirePermission } from "@/lib/auth/server-auth";
import { LessonMediaPlayerClient } from "@/components/student/LessonMediaPlayerClient";

export default async function StudentLessonPlayerPage({
  params,
}: {
  params: Promise<{ courseId: string; lessonId: string }>;
}) {
  await requirePermission("courses:read");
  const { courseId, lessonId } = await params;

  return <LessonMediaPlayerClient courseId={courseId} lessonId={lessonId} />;
}

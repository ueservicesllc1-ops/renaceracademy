import { requireRoles } from "@/lib/auth/server-auth";
import { StudentLearningGoalsClient } from "@/components/quality/StudentLearningGoalsClient";

export default async function StudentLearningGoalsPage() {
  await requireRoles(["student"]);
  return <StudentLearningGoalsClient />;
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth/server-auth";
import {
  getAssessmentById,
  listAssessmentResults,
  listSubmissions,
} from "@/lib/db/repositories/assessments.repository";
import { sanitizeResultForStudentOrParent } from "@/lib/assessments/grading-engine";
import { Badge, Card, PageHeader } from "@/components/ui";
import { StudentAssessmentSubmitClient } from "@/components/student/StudentAssessmentSubmitClient";

export default async function StudentAssessmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("assessments:read");
  const { id } = await params;
  const assessment = await getAssessmentById(id);

  if (!assessment || assessment.status === "draft" || assessment.status === "archived") {
    notFound();
  }

  const [submissions, results] = await Promise.all([
    listSubmissions({ assessmentId: id, studentId: user.uid }),
    listAssessmentResults({ assessmentId: id, studentId: user.uid, status: "published" }),
  ]);

  const submission = submissions[0] ?? null;
  const publishedResult = results[0]
    ? sanitizeResultForStudentOrParent(results[0])
    : null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader
          eyebrow="Assessment Detail"
          title={assessment.title}
          description={`${assessment.assessmentType.replace(/_/g, " ")} · Max ${assessment.maxScore} · Weight ${assessment.weight}%`}
        />
        <Link href="/student/assessments" className="text-sm text-gold-700 hover:underline">
          ← Back to Assessments
        </Link>
      </div>

      {assessment.evaluationInstructions && (
        <Card>
          <h3 className="mb-2 font-serif text-base text-charcoal">Instructions</h3>
          <p className="text-sm text-charcoal whitespace-pre-line">
            {assessment.evaluationInstructions}
          </p>
        </Card>
      )}

      {publishedResult && (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs uppercase tracking-wider text-neutral-gray">Published Result</p>
              <p className="mt-1 font-serif text-2xl text-charcoal">
                {publishedResult.rawScore}/{publishedResult.maxScore} ({publishedResult.percentageScore}%) — {publishedResult.performanceLabel}
              </p>
            </div>
            <Badge variant={publishedResult.passed ? "success" : "error"}>
              {publishedResult.passed ? "Passed" : "Needs Improvement"}
            </Badge>
          </div>
          {publishedResult.publicFeedback && (
            <div className="mt-4 border-t border-border-gray pt-3">
              <p className="text-xs uppercase tracking-wider text-neutral-gray">Teacher Feedback</p>
              <p className="mt-1 text-sm text-charcoal">{publishedResult.publicFeedback}</p>
            </div>
          )}
        </Card>
      )}

      <StudentAssessmentSubmitClient
        assessmentId={id}
        programId={assessment.programId}
        acceptingSubmissions={assessment.status === "published" || assessment.status === "open"}
        initialSubmission={submission}
      />
    </div>
  );
}

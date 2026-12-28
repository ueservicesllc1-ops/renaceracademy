"use client";

import * as React from "react";
import Link from "next/link";
import type { StudentDocument } from "@/lib/db/models";
import type { AcademicProgressionRequestDocument } from "@/lib/db/assessment-models";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  Table,
  useNotifications,
  type TableColumn,
} from "@/components/ui";

export function StudentProgressAdminClient({ canApprove }: { canApprove: boolean }) {
  const { notify } = useNotifications();
  const [students, setStudents] = React.useState<StudentDocument[]>([]);
  const [requests, setRequests] = React.useState<AcademicProgressionRequestDocument[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/student-progress");
      if (!res.ok) throw new Error("Failed to load student progress");
      const data = await res.json();
      setStudents(data.students ?? []);
      setRequests(data.progressionRequests ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load student progress");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const decide = async (requestId: string, decision: "approved" | "rejected") => {
    try {
      const res = await fetch("/api/admin/student-progress", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestId,
          decision,
          decisionNotes:
            decision === "approved"
              ? "Approved by authorized academic leadership after competency & grade review."
              : "Returned for further academic development before level advancement.",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to submit decision");
      notify({
        title: `Progression ${decision}`,
        message: "Decision recorded in audit logs and student history preserved.",
        tone: "success",
      });
      await load();
    } catch (e) {
      notify({
        title: "Decision failed",
        message: e instanceof Error ? e.message : "Authorization required",
        tone: "error",
      });
    }
  };

  if (loading) return <LoadingState label="Loading student progress and progression queue..." />;
  if (error) return <ErrorState title="Could not load progress" description={error} onRetry={load} />;

  const studentCols: TableColumn<StudentDocument>[] = [
    {
      key: "name",
      header: "Student",
      render: (s) => (
        <Link
          href={`/admin/students/${s.id}/progress`}
          className="font-medium text-charcoal hover:text-gold-700 hover:underline"
        >
          {s.fullName}
        </Link>
      ),
    },
    { key: "level", header: "Current Level", render: (s) => <Badge variant="default">{s.currentAcademicLevel}</Badge> },
    { key: "programs", header: "Programs", render: (s) => <span className="text-sm text-neutral-gray">{s.academicProgramIds.join(", ") || "—"}</span> },
    {
      key: "action",
      header: "Progress",
      render: (s) => (
        <Link href={`/admin/students/${s.id}/progress`} className="text-sm font-medium text-gold-700 hover:underline">
          View Progress →
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <Card>
        <h3 className="mb-2 font-serif text-lg text-charcoal">
          Academic Level Progression Queue ({requests.length})
        </h3>
        <p className="mb-4 text-xs text-neutral-gray">
          Students are never automatically promoted. Only authorized academic leadership may approve level advancement.
        </p>
        {requests.length === 0 ? (
          <EmptyState
            title="No progression requests pending"
            description="Recommendations submitted by teachers or coordinators will appear here for academic leadership review."
          />
        ) : (
          <div className="space-y-3">
            {requests.map((req) => (
              <div
                key={req.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded border border-border-gray p-4"
              >
                <div>
                  <p className="text-sm font-medium text-charcoal">
                    Student {req.studentId} · {req.fromAcademicLevelId} → {req.toAcademicLevelId} ({req.programId})
                  </p>
                  <p className="text-xs text-neutral-gray">{req.recommendationNotes}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant={
                      req.status === "approved"
                        ? "success"
                        : req.status === "rejected"
                          ? "error"
                          : "warning"
                    }
                  >
                    {req.status.replace(/_/g, " ")}
                  </Badge>
                  {canApprove && req.status === "under_review" && (
                    <>
                      <Button size="sm" onClick={() => decide(req.id, "approved")}>
                        Approve
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => decide(req.id, "rejected")}>
                        Reject
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card padding="none">
        <div className="border-b border-border-gray px-5 py-3">
          <h3 className="font-serif text-base text-charcoal">Students Academic Progress Directory</h3>
        </div>
        {students.length === 0 ? (
          <div className="p-6">
            <EmptyState title="No students registered" description="Students will appear here once enrolled." />
          </div>
        ) : (
          <Table columns={studentCols} data={students} keyExtractor={(s) => s.id} />
        )}
      </Card>
    </div>
  );
}

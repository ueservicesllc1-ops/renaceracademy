"use client";

import * as React from "react";
import type { ClassAssignmentDocument, ClassGroupDocument } from "@/lib/db/operations-models";
import type {
  AssessmentDocument,
  AssessmentResultDocument,
  GradebookRecordDocument,
} from "@/lib/db/assessment-models";
import {
  Badge,
  Card,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  Select,
} from "@/components/ui";

export function TeacherGradebookClient() {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [classes, setClasses] = React.useState<ClassGroupDocument[]>([]);
  const [activeClassId, setActiveClassId] = React.useState<string>("");
  const [roster, setRoster] = React.useState<ClassAssignmentDocument[]>([]);
  const [assessments, setAssessments] = React.useState<AssessmentDocument[]>([]);
  const [results, setResults] = React.useState<AssessmentResultDocument[]>([]);
  const [gradebookRecords, setGradebookRecords] = React.useState<GradebookRecordDocument[]>([]);
  const [search, setSearch] = React.useState("");

  const load = React.useCallback(async (classId?: string) => {
    setLoading(true);
    setError(null);
    try {
      const qs = classId ? `?classGroupId=${encodeURIComponent(classId)}` : "";
      const res = await fetch(`/api/teacher/gradebook${qs}`);
      if (!res.ok) throw new Error("Failed to load class gradebook");
      const data = await res.json();
      setClasses(data.classes ?? []);
      setActiveClassId(data.activeClassId ?? "");
      setRoster(data.roster ?? []);
      setAssessments(data.assessments ?? []);
      setResults(data.results ?? []);
      setGradebookRecords(data.gradebookRecords ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load gradebook");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const filteredRoster = roster.filter(
    (r) => !search.trim() || r.studentId.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) return <LoadingState label="Loading class gradebook..." />;
  if (error) return <ErrorState title="Gradebook unavailable" description={error} onRetry={() => load(activeClassId)} />;

  if (classes.length === 0) {
    return (
      <EmptyState
        title="No assigned classes"
        description="Once you are assigned to a class group, its gradebook will appear here."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Select
          value={activeClassId}
          onChange={(e) => {
            setActiveClassId(e.target.value);
            void load(e.target.value);
          }}
          options={classes.map((c) => ({
            value: c.id,
            label: `${c.code} — ${c.name}`,
          }))}
          className="w-72"
        />
        <Input
          placeholder="Search student ID..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-60"
        />
      </div>

      {filteredRoster.length === 0 ? (
        <EmptyState
          title="No students enrolled in this class"
          description="Students assigned to this class will appear in the gradebook matrix."
        />
      ) : (
        <Card padding="none">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border-gray bg-warm-ivory text-xs uppercase tracking-wider text-neutral-gray">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  {assessments.map((a) => (
                    <th key={a.id} className="px-4 py-3">
                      <div>{a.title}</div>
                      <div className="font-normal text-[11px]">
                        Max {a.maxScore} · {a.weight}%
                      </div>
                    </th>
                  ))}
                  <th className="px-4 py-3">Weighted Average</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-gray">
                {filteredRoster.map((assignment) => {
                  const gb = gradebookRecords.find(
                    (g) => g.studentId === assignment.studentId
                  );
                  return (
                    <tr key={assignment.id} className="hover:bg-warm-ivory/40">
                      <td className="px-4 py-3 font-medium text-charcoal">
                        {assignment.studentId}
                      </td>
                      {assessments.map((a) => {
                        const res = results.find(
                          (r) =>
                            r.assessmentId === a.id &&
                            r.studentId === assignment.studentId
                        );
                        return (
                          <td key={a.id} className="px-4 py-3">
                            {res ? (
                              <div className="flex items-center gap-1.5">
                                <span className="font-medium text-charcoal">
                                  {res.percentageScore}%
                                </span>
                                <Badge variant={res.status === "published" ? "success" : "warning"}>
                                  {res.status}
                                </Badge>
                              </div>
                            ) : (
                              <span className="text-neutral-gray">Pending</span>
                            )}
                          </td>
                        );
                      })}
                      <td className="px-4 py-3">
                        {gb && gb.weightedPercentage !== null ? (
                          <div>
                            <span className="font-semibold text-charcoal">
                              {gb.weightedPercentage}%
                            </span>
                            {gb.performanceLabel && (
                              <span className="ml-2 text-xs text-neutral-gray">
                                ({gb.performanceLabel})
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-neutral-gray">
                            Incomplete ({gb?.completedAssessmentCount ?? 0}/{assessments.length})
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

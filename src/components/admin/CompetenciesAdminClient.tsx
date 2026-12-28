"use client";

import * as React from "react";
import type { CompetencyDocument } from "@/lib/db/academic-models";
import {
  COMPETENCY_ACHIEVEMENT_STATES,
  type StudentCompetencyProgressDocument,
} from "@/lib/db/assessment-models";
import { OFFICIAL_ACADEMIC_LEVEL_IDS } from "@/lib/db/models";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  LoadingState,
  Select,
  Table,
  Textarea,
  useNotifications,
  type TableColumn,
} from "@/components/ui";

export function CompetenciesAdminClient({ canEvaluate }: { canEvaluate: boolean }) {
  const { notify } = useNotifications();
  const [definitions, setDefinitions] = React.useState<CompetencyDocument[]>([]);
  const [evaluations, setEvaluations] = React.useState<StudentCompetencyProgressDocument[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const [studentId, setStudentId] = React.useState("");
  const [programId, setProgramId] = React.useState("piano");
  const [academicLevelId, setAcademicLevelId] = React.useState<string>("beginner");
  const [competencyId, setCompetencyId] = React.useState("");
  const [state, setState] = React.useState<string>("developing");
  const [evidence, setEvidence] = React.useState("");
  const [feedback, setFeedback] = React.useState("");

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/competencies");
      if (!res.ok) throw new Error("Failed to load competencies");
      const data = await res.json();
      setDefinitions(data.definitions ?? []);
      setEvaluations(data.evaluations ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load competencies");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const handleRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/competencies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId,
          programId,
          academicLevelId,
          competencyId,
          state,
          evidence,
          feedback,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to record competency evaluation");
      notify({
        title: "Competency evaluation recorded",
        message: "Historical competency entry appended without overwriting prior records.",
        tone: "success",
      });
      setEvidence("");
      setFeedback("");
      await load();
    } catch (err) {
      notify({
        title: "Evaluation failed",
        message: err instanceof Error ? err.message : "Error recording competency",
        tone: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const columns: TableColumn<StudentCompetencyProgressDocument>[] = [
    { key: "student", header: "Student ID", render: (e) => <span className="text-sm font-medium text-charcoal">{e.studentId}</span> },
    { key: "comp", header: "Competency", render: (e) => <span className="text-sm text-charcoal">{e.competencyId}</span> },
    {
      key: "state",
      header: "Achievement State",
      render: (e) => (
        <Badge
          variant={
            e.state === "mastered" || e.state === "proficient" || e.state === "competent"
              ? "success"
              : "default"
          }
        >
          {e.state.replace(/_/g, " ")}
        </Badge>
      ),
    },
    { key: "evidence", header: "Evidence", render: (e) => <span className="text-xs text-neutral-gray">{e.evidence}</span> },
    { key: "date", header: "Evaluated", render: (e) => <span className="text-xs text-neutral-gray">{e.evaluatedAt.slice(0, 10)}</span> },
  ];

  if (loading) return <LoadingState label="Loading competency catalog and evaluations..." />;
  if (error) return <ErrorState title="Could not load competencies" description={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      {canEvaluate && (
        <Card>
          <h3 className="mb-3 font-serif text-lg text-charcoal">
            Record Student Competency Evaluation
          </h3>
          <p className="mb-4 text-xs text-neutral-gray">
            Competency evaluations are append-only to preserve historical reassessments. Attendance alone never marks a competency achieved.
          </p>
          <form onSubmit={handleRecord} className="grid gap-4 md:grid-cols-3">
            <FormField label="Student ID" required>
              <Input value={studentId} onChange={(e) => setStudentId(e.target.value)} required />
            </FormField>
            <FormField label="Program ID" required>
              <Input value={programId} onChange={(e) => setProgramId(e.target.value)} required />
            </FormField>
            <FormField label="Academic Level" required>
              <Select
                value={academicLevelId}
                onChange={(e) => setAcademicLevelId(e.target.value)}
                options={OFFICIAL_ACADEMIC_LEVEL_IDS.map((l) => ({ value: l, label: l }))}
              />
            </FormField>
            <FormField label="Competency ID" required>
              <Input
                value={competencyId}
                onChange={(e) => setCompetencyId(e.target.value)}
                placeholder={definitions[0]?.id ?? "Competency document ID"}
                required
              />
            </FormField>
            <FormField label="Achievement State" required>
              <Select
                value={state}
                onChange={(e) => setState(e.target.value)}
                options={COMPETENCY_ACHIEVEMENT_STATES.map((s) => ({
                  value: s,
                  label: s.replace(/_/g, " "),
                }))}
              />
            </FormField>
            <FormField label="Evidence" required>
              <Input
                value={evidence}
                onChange={(e) => setEvidence(e.target.value)}
                placeholder="e.g., Passed Midterm Scale Jury"
                required
              />
            </FormField>
            <div className="md:col-span-3">
              <FormField label="Constructive Feedback">
                <Textarea
                  rows={2}
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                />
              </FormField>
            </div>
            <div className="md:col-span-3 flex justify-end">
              <Button type="submit" disabled={submitting}>
                {submitting ? "Recording..." : "Append Evaluation"}
              </Button>
            </div>
          </form>
        </Card>
      )}

      <Card padding="none">
        <div className="border-b border-border-gray px-5 py-3">
          <h3 className="font-serif text-base text-charcoal">
            Historical Competency Evaluations ({evaluations.length})
          </h3>
        </div>
        {evaluations.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No competency evaluations recorded"
              description="Evaluations will appear here as teachers assess student competencies."
            />
          </div>
        ) : (
          <Table columns={columns} data={evaluations} keyExtractor={(e) => e.id} />
        )}
      </Card>
    </div>
  );
}

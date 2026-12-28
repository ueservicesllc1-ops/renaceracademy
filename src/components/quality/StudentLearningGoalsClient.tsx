"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Plus } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import { getAcademicQualityCopy } from "@/i18n/academic-quality";
import type { StudentLearningGoalDTO } from "@/lib/quality/dto-projections";
import type { CompetencyDomainType } from "@/lib/db/academic-models";
import { OFFICIAL_ACADEMIC_LEVEL_IDS, type AcademicLevelId } from "@/lib/db/models";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  LoadingState,
  PageHeader,
  Select,
  Textarea,
  useNotifications,
} from "@/components/ui";

const OFFICIAL_PROGRAMS = [
  { value: "piano", label: "Piano & Keyboard" },
  { value: "guitar", label: "Acoustic & Electric Guitar" },
  { value: "bass", label: "Electric Bass" },
  { value: "drums", label: "Drums & Percussion" },
  { value: "vocals", label: "Singing & Vocal Technique" },
  { value: "music_production", label: "Music Production" },
];

export function StudentLearningGoalsClient() {
  const { locale } = useLanguage();
  const copy = getAcademicQualityCopy(locale);
  const { notify } = useNotifications();

  const [goals, setGoals] = React.useState<StudentLearningGoalDTO[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const [programId, setProgramId] = React.useState("piano");
  const [academicLevelId, setAcademicLevelId] =
    React.useState<AcademicLevelId>("beginner");
  const [domainType, setDomainType] =
    React.useState<CompetencyDomainType>("practical");
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [targetDate, setTargetDate] = React.useState("");

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/student/learning-goals", {
        cache: "no-store",
      });
      if (res.status === 401) {
        setError(copy.common.sessionExpired);
        return;
      }
      if (res.status === 403) {
        setError(copy.common.accessDenied);
        return;
      }
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? copy.common.loadError);
      setGoals(json.items ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : copy.common.loadError);
    } finally {
      setLoading(false);
    }
  }, [copy.common.accessDenied, copy.common.loadError, copy.common.sessionExpired]);

  React.useEffect(() => {
    void load();
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/student/learning-goals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          programId,
          academicLevelId,
          domainType,
          title: title.trim(),
          description: description.trim(),
          targetDate: targetDate || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Could not create goal");
      setTitle("");
      setDescription("");
      setTargetDate("");
      notify({
        title: copy.student.newPersonalGoal,
        message: copy.common.goalStatus.active,
        tone: "success",
      });
      await load();
    } catch (e) {
      notify({
        title: copy.common.loadError,
        message: e instanceof Error ? e.message : copy.common.loadError,
        tone: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  async function updatePersonalGoalStatus(
    goalId: string,
    status: "active" | "in_progress" | "archived"
  ) {
    try {
      const res = await fetch("/api/student/learning-goals", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goalId, status }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Update failed");
      await load();
    } catch (e) {
      notify({
        title: copy.common.loadError,
        message: e instanceof Error ? e.message : copy.common.loadError,
        tone: "error",
      });
    }
  }

  if (loading) return <LoadingState label={copy.common.loading} />;
  if (error) {
    return (
      <ErrorState
        title={copy.common.loadError}
        description={error}
        onRetry={load}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader
          eyebrow={copy.student.eyebrow}
          title={copy.student.goalsTitle}
          description={copy.student.goalsSubtitle}
        />
        <Link href="/student/progress">
          <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="h-4 w-4" />}>
            {copy.student.backToProgress}
          </Button>
        </Link>
      </div>

      {/* Create Personal Goal Form */}
      <Card>
        <h2 className="mb-4 font-serif text-lg text-charcoal">
          {copy.student.newPersonalGoal}
        </h2>
        <form onSubmit={handleCreate} className="grid gap-4 md:grid-cols-2">
          <FormField label={copy.student.goalTitleLabel} required>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              minLength={3}
              required
            />
          </FormField>
          <FormField label={copy.student.goalDomainLabel}>
            <Select
              value={domainType}
              onChange={(e) =>
                setDomainType(e.target.value as CompetencyDomainType)
              }
              options={[
                { value: "practical", label: copy.common.domains.practical },
                { value: "theoretical", label: copy.common.domains.theoretical },
                { value: "integrated", label: copy.common.domains.integrated },
              ]}
            />
          </FormField>
          <FormField label={copy.director.filterProgram}>
            <Select
              value={programId}
              onChange={(e) => setProgramId(e.target.value)}
              options={OFFICIAL_PROGRAMS}
            />
          </FormField>
          <FormField label={copy.director.filterLevel}>
            <Select
              value={academicLevelId}
              onChange={(e) =>
                setAcademicLevelId(e.target.value as AcademicLevelId)
              }
              options={OFFICIAL_ACADEMIC_LEVEL_IDS.map((lvl) => ({
                value: lvl,
                label: lvl,
              }))}
            />
          </FormField>
          <FormField label={copy.student.goalTargetDateLabel}>
            <Input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
            />
          </FormField>
          <FormField label={copy.student.goalDescLabel}>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
            />
          </FormField>
          <div className="md:col-span-2 flex justify-end">
            <Button
              type="submit"
              variant="gold"
              size="sm"
              disabled={saving}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              {saving ? copy.common.saving : copy.common.create}
            </Button>
          </div>
        </form>
      </Card>

      {/* Goals List */}
      <Card>
        <h2 className="mb-4 font-serif text-lg text-charcoal">
          {copy.student.goalsSectionTitle} ({goals.length})
        </h2>
        {goals.length === 0 ? (
          <EmptyState
            title={copy.student.emptyGoalsTitle}
            description={copy.student.emptyGoalsDesc}
          />
        ) : (
          <div className="space-y-3">
            {goals.map((g) => (
              <div
                key={g.id}
                className="flex flex-wrap items-start justify-between gap-3 rounded border border-border-gray p-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium text-charcoal">{g.title}</p>
                    <Badge
                      variant={
                        g.origin === "student_personal" ? "default" : "gold"
                      }
                    >
                      {copy.common.goalOrigin[g.origin]}
                    </Badge>
                    <Badge
                      variant={
                        g.status === "achieved"
                          ? "success"
                          : g.status === "in_progress"
                            ? "warning"
                            : "default"
                      }
                    >
                      {copy.common.goalStatus[g.status]}
                    </Badge>
                    {g.isTeacherVerified && (
                      <Badge variant="success">
                        <CheckCircle2 className="mr-1 inline h-3 w-3" />
                        {copy.student.teacherVerifiedBadge}
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-neutral-gray">
                    {copy.common.domains[g.domainType]} · {g.programId} ·{" "}
                    {g.academicLevelId}
                    {g.targetDate ? ` · ${g.targetDate}` : ""}
                  </p>
                  {g.description && (
                    <p className="text-xs text-charcoal">{g.description}</p>
                  )}
                  {g.publicGuidance && (
                    <p className="text-xs text-gold-700">{g.publicGuidance}</p>
                  )}
                </div>

                {/* Students may update status ONLY on their own personal goals */}
                {g.origin === "student_personal" && g.status !== "achieved" && (
                  <div className="flex gap-2">
                    {g.status !== "in_progress" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          updatePersonalGoalStatus(g.id, "in_progress")
                        }
                      >
                        {copy.common.goalStatus.in_progress}
                      </Button>
                    )}
                    {g.status !== "archived" && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => updatePersonalGoalStatus(g.id, "archived")}
                      >
                        {copy.common.goalStatus.archived}
                      </Button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

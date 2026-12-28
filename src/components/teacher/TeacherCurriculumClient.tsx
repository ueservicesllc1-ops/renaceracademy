"use client";

import * as React from "react";
import type {
  AcademicResourceDocument,
  CurriculumDocument,
  LessonDocument,
  SubjectDocument,
} from "@/lib/db/academic-models";
import {
  Alert,
  Badge,
  Card,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  LoadingState,
  Tabs,
} from "@/components/ui";

interface TeacherContentPayload {
  assignedProgramIds: string[];
  curricula: CurriculumDocument[];
  subjects: SubjectDocument[];
  lessons: LessonDocument[];
  resources: AcademicResourceDocument[];
}

export function TeacherCurriculumClient() {
  const [data, setData] = React.useState<TeacherContentPayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadContent = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/teacher/academic-content");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Unable to load curriculum");
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load content");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadContent();
  }, [loadContent]);

  if (loading) {
    return (
      <Card padding="lg">
        <LoadingState variant="skeleton" label="Loading authorized curriculum..." />
      </Card>
    );
  }
  if (error || !data) {
    return (
      <ErrorState
        title="Unable to load academic content"
        description={error ?? "Could not retrieve curriculum records."}
        onRetry={loadContent}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-eyebrow text-gold mb-1">Teacher Portal · Read-Only</p>
        <h1 className="font-display text-3xl font-medium text-charcoal">
          Authorized Academic Content
        </h1>
        <p className="mt-1 text-sm text-neutral-gray">
          Published curricula, subjects, lesson plans, and teaching resources for
          your assigned academic programs.
        </p>
      </div>

      <Alert variant="info">
        Published institutional curricula are managed by Academic Administration.
        Teachers have read-only access to content scoped to their assigned programs.
      </Alert>

      <Card padding="md">
        <CardHeader>
          <CardTitle>Assigned Programs</CardTitle>
        </CardHeader>
        <div className="flex flex-wrap gap-2">
          {data.assignedProgramIds.length > 0 ? (
            data.assignedProgramIds.map((p) => (
              <Badge key={p} variant="gold">
                {p}
              </Badge>
            ))
          ) : (
            <span className="text-xs text-neutral-gray">
              No programs assigned yet. Contact Academic Administration.
            </span>
          )}
        </div>
      </Card>

      <Card padding="md">
        <Tabs
          tabs={[
            {
              id: "curricula",
              label: "Published Curricula",
              badge: data.curricula.length,
              content:
                data.curricula.length === 0 ? (
                  <EmptyState
                    title="No published curricula available"
                    description="Published curricula for your assigned programs will appear here."
                  />
                ) : (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {data.curricula.map((c) => (
                      <Card key={c.id} variant="ivory" padding="md">
                        <div className="flex items-center justify-between gap-2">
                          <Badge variant="gold">v{c.currentVersionNumber}</Badge>
                          <Badge variant="default">{c.programId} · {c.academicLevelId}</Badge>
                        </div>
                        <h3 className="mt-3 font-display text-xl font-medium text-charcoal">
                          {c.title}
                        </h3>
                        <p className="mt-1 text-xs text-neutral-gray">{c.code}</p>
                      </Card>
                    ))}
                  </div>
                ),
            },
            {
              id: "subjects",
              label: "Subjects",
              badge: data.subjects.length,
              content:
                data.subjects.length === 0 ? (
                  <EmptyState
                    title="No active subjects found"
                    description="Subjects associated with your assigned programs will appear here."
                  />
                ) : (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {data.subjects.map((s) => (
                      <Card key={s.id} variant="ivory" padding="md">
                        <div className="flex items-center justify-between gap-2">
                          <Badge variant="default">{s.code}</Badge>
                          {s.isTransversalTheory && (
                            <Badge variant="gold">Integrated Theory</Badge>
                          )}
                        </div>
                        <h3 className="mt-2 font-display text-lg font-medium text-charcoal">
                          {s.name.en}
                        </h3>
                        <p className="text-xs text-neutral-gray">{s.name.es}</p>
                      </Card>
                    ))}
                  </div>
                ),
            },
            {
              id: "lessons",
              label: "Published Lessons",
              badge: data.lessons.length,
              content:
                data.lessons.length === 0 ? (
                  <EmptyState
                    title="No published lessons available"
                    description="Published lesson plans for your assigned programs will appear here."
                  />
                ) : (
                  <div className="space-y-3">
                    {data.lessons.map((l) => (
                      <Card key={l.id} variant="ivory" padding="md">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-display text-lg font-medium text-charcoal">
                            {l.title}
                          </h3>
                          <Badge variant="default">
                            {l.suggestedDurationMinutes} min
                          </Badge>
                        </div>
                        <p className="mt-1 text-xs text-neutral-gray">
                          {l.programId} · {l.academicLevelId}
                        </p>
                      </Card>
                    ))}
                  </div>
                ),
            },
            {
              id: "resources",
              label: "Teaching Materials",
              badge: data.resources.length,
              content:
                data.resources.length === 0 ? (
                  <EmptyState
                    title="No authorized resources yet"
                    description="Teaching materials visible to assigned teachers will appear here."
                  />
                ) : (
                  <div className="space-y-3">
                    {data.resources.map((r) => (
                      <Card key={r.id} variant="ivory" padding="md">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-medium text-charcoal">{r.title}</h3>
                          <Badge variant="gold">{r.resourceType}</Badge>
                        </div>
                        <p className="mt-1 text-xs text-neutral-gray">
                          {r.programId} · {r.academicLevelId} · {r.visibility}
                        </p>
                      </Card>
                    ))}
                  </div>
                ),
            },
          ]}
        />
      </Card>
    </div>
  );
}

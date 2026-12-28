"use client";

import * as React from "react";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import type { LessonDocument } from "@/lib/db/academic-models";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  LoadingState,
  Modal,
  Select,
  Table,
  Textarea,
  useNotifications,
  type TableColumn,
} from "@/components/ui";

export function LessonsAdminClient({ canWrite }: { canWrite: boolean }) {
  const { notify } = useNotifications();
  const [items, setItems] = React.useState<LessonDocument[]>([]);
  const [nextCursor, setNextCursor] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");
  const [programFilter, setProgramFilter] = React.useState("");

  const [createOpen, setCreateOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [programId, setProgramId] = React.useState("piano");
  const [levelId, setLevelId] = React.useState("beginner");
  const [curriculumId, setCurriculumId] = React.useState("");
  const [subjectId, setSubjectId] = React.useState("");
  const [unitId, setUnitId] = React.useState("");
  const [topicId, setTopicId] = React.useState("");
  const [duration, setDuration] = React.useState(45);
  const [theoryText, setTheoryText] = React.useState("");
  const [practiceText, setPracticeText] = React.useState("");
  const [homework, setHomework] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const loadLessons = React.useCallback(
    async (cursor?: string | null) => {
      if (!cursor) setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({ limit: "20" });
        if (search.trim()) params.set("search", search.trim());
        if (programFilter) params.set("programId", programFilter);
        if (cursor) params.set("cursor", cursor);
        const res = await fetch(`/api/admin/lessons?${params.toString()}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load lessons");
        setItems((prev) => (cursor ? [...prev, ...data.items] : data.items));
        setNextCursor(data.nextCursor ?? null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load lessons");
      } finally {
        setLoading(false);
      }
    },
    [search, programFilter]
  );

  React.useEffect(() => {
    const t = setTimeout(() => loadLessons(null), 150);
    return () => clearTimeout(t);
  }, [loadLessons]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/lessons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          programId,
          academicLevelId: levelId,
          curriculumId: curriculumId.trim(),
          subjectId: subjectId.trim(),
          unitId: unitId.trim(),
          topicId: topicId.trim(),
          suggestedDurationMinutes: Number(duration),
          theoreticalExplanation: theoryText,
          practicalDemonstration: practiceText,
          homeworkAssignment: homework,
          status: "draft",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create lesson");
      notify({ tone: "success", title: "Lesson created" });
      setCreateOpen(false);
      setTitle("");
      setTheoryText("");
      setPracticeText("");
      setHomework("");
      loadLessons(null);
    } catch (err) {
      notify({
        tone: "error",
        title: "Creation failed",
        message: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setSaving(false);
    }
  };

  const columns: TableColumn<LessonDocument>[] = [
    {
      key: "title",
      header: "Lesson",
      render: (r) => (
        <Link
          href={`/admin/lessons/${r.id}`}
          className="font-medium text-charcoal hover:text-gold"
        >
          {r.title}
        </Link>
      ),
    },
    {
      key: "scope",
      header: "Program & Level",
      render: (r) => (
        <div className="flex gap-1.5">
          <Badge variant="default">{r.programId}</Badge>
          <Badge variant="default">{r.academicLevelId}</Badge>
        </div>
      ),
    },
    {
      key: "duration",
      header: "Duration",
      render: (r) => <span className="text-xs">{r.suggestedDurationMinutes} min</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <Badge variant={r.status === "published" ? "success" : "gold"}>
          {r.status}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-eyebrow text-gold mb-1">Academic Management</p>
          <h1 className="font-display text-3xl font-medium text-charcoal">
            Lesson Library
          </h1>
          <p className="mt-1 text-sm text-neutral-gray">
            Prepare reusable structured lesson plans for faculty delivery.
          </p>
        </div>
        {canWrite && (
          <Button
            variant="primary"
            size="md"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => setCreateOpen(true)}
          >
            Create Lesson Plan
          </Button>
        )}
      </div>

      <Card padding="md">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-gray" />
            <Input
              aria-label="Search lessons"
              placeholder="Search lesson title..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select
            aria-label="Filter by program"
            value={programFilter}
            onChange={(e) => setProgramFilter(e.target.value)}
            options={[
              { value: "", label: "All Programs" },
              { value: "piano", label: "Piano & Keyboard" },
              { value: "guitar", label: "Guitar" },
              { value: "bass", label: "Electric Bass" },
              { value: "drums", label: "Drums & Percussion" },
              { value: "singing", label: "Singing" },
              { value: "music-production", label: "Music Production" },
            ]}
          />
        </div>
      </Card>

      {loading ? (
        <Card padding="lg">
          <LoadingState variant="skeleton" label="Loading lesson library..." />
        </Card>
      ) : error ? (
        <ErrorState
          title="Unable to load lessons"
          description={error}
          onRetry={() => loadLessons(null)}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No lesson plans created yet"
          description="Author structured lesson plans tied to curricula, subjects, units, and topics."
        />
      ) : (
        <div className="space-y-4">
          <Table
            columns={columns}
            data={items}
            keyExtractor={(r) => r.id}
            caption="Lesson library"
          />
          {nextCursor && (
            <div className="flex justify-center">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => loadLessons(nextCursor)}
              >
                Load More Lessons
              </Button>
            </div>
          )}
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Lesson Plan"
        size="lg"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <FormField label="Lesson Title" htmlFor="ls-title" required>
            <Input
              id="ls-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </FormField>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField label="Program" htmlFor="ls-prog">
              <Select
                id="ls-prog"
                value={programId}
                onChange={(e) => setProgramId(e.target.value)}
                options={[
                  { value: "piano", label: "Piano" },
                  { value: "guitar", label: "Guitar" },
                  { value: "bass", label: "Bass" },
                  { value: "drums", label: "Drums" },
                  { value: "singing", label: "Singing" },
                  { value: "music-production", label: "Music Production" },
                ]}
              />
            </FormField>
            <FormField label="Level" htmlFor="ls-lvl">
              <Select
                id="ls-lvl"
                value={levelId}
                onChange={(e) => setLevelId(e.target.value)}
                options={[
                  { value: "initiation", label: "Initiation" },
                  { value: "beginner", label: "Beginner" },
                  { value: "intermediate", label: "Intermediate" },
                  { value: "advanced", label: "Advanced" },
                  { value: "specialization", label: "Specialization" },
                ]}
              />
            </FormField>
            <FormField label="Duration (min)" htmlFor="ls-dur">
              <Input
                id="ls-dur"
                type="number"
                min={10}
                max={240}
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
              />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <FormField label="Curriculum ID" htmlFor="ls-cur" required>
              <Input
                id="ls-cur"
                value={curriculumId}
                onChange={(e) => setCurriculumId(e.target.value)}
              />
            </FormField>
            <FormField label="Subject ID" htmlFor="ls-sub" required>
              <Input
                id="ls-sub"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
              />
            </FormField>
            <FormField label="Unit ID" htmlFor="ls-unit" required>
              <Input
                id="ls-unit"
                value={unitId}
                onChange={(e) => setUnitId(e.target.value)}
              />
            </FormField>
            <FormField label="Topic ID" htmlFor="ls-top" required>
              <Input
                id="ls-top"
                value={topicId}
                onChange={(e) => setTopicId(e.target.value)}
              />
            </FormField>
          </div>
          <FormField label="Theoretical Explanation" htmlFor="ls-th">
            <Textarea
              id="ls-th"
              rows={2}
              value={theoryText}
              onChange={(e) => setTheoryText(e.target.value)}
            />
          </FormField>
          <FormField label="Practical Demonstration" htmlFor="ls-pr">
            <Textarea
              id="ls-pr"
              rows={2}
              value={practiceText}
              onChange={(e) => setPracticeText(e.target.value)}
            />
          </FormField>
          <FormField label="Homework / Practice Assignment" htmlFor="ls-hw">
            <Textarea
              id="ls-hw"
              rows={2}
              value={homework}
              onChange={(e) => setHomework(e.target.value)}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={saving}>
              Create Lesson
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

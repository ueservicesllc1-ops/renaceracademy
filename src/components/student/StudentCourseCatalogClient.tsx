"use client";

import * as React from "react";
import Link from "next/link";
import type { DigitalCourseDocument } from "@/lib/db/lms-models";
import { OFFICIAL_ACADEMIC_LEVEL_IDS } from "@/lib/db/models";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Select,
  useNotifications,
} from "@/components/ui";

export function StudentCourseCatalogClient({
  courses,
  accessibleIds,
  pendingRequestCourseIds,
}: {
  courses: DigitalCourseDocument[];
  accessibleIds: string[];
  pendingRequestCourseIds: string[];
}) {
  const { notify } = useNotifications();
  const [search, setSearch] = React.useState("");
  const [levelFilter, setLevelFilter] = React.useState("");
  const [langFilter, setLangFilter] = React.useState("");
  const [requested, setRequested] = React.useState<Set<string>>(
    new Set(pendingRequestCourseIds)
  );
  const accessibleSet = React.useMemo(() => new Set(accessibleIds), [accessibleIds]);

  const filtered = courses.filter((c) => {
    if (levelFilter && c.academicLevelId !== levelFilter) return false;
    if (langFilter && c.language !== langFilter) return false;
    if (
      search.trim() &&
      !c.title.en.toLowerCase().includes(search.toLowerCase()) &&
      !c.title.es.toLowerCase().includes(search.toLowerCase()) &&
      !c.programId.toLowerCase().includes(search.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const requestAccess = async (courseId: string) => {
    try {
      const res = await fetch("/api/student/course-catalog/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId,
          reason: "Requesting access through the Renacer Student Course Catalog.",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Request failed");
      setRequested((prev) => new Set(prev).add(courseId));
      notify({
        title: "Access request submitted",
        message: "An authorized academic administrator will review your request.",
        tone: "success",
      });
    } catch (e) {
      notify({
        title: "Request failed",
        message: e instanceof Error ? e.message : "Could not submit request",
        tone: "error",
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-3">
        <Input
          placeholder="Search published courses..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-64"
        />
        <Select
          value={levelFilter}
          onChange={(e) => setLevelFilter(e.target.value)}
          options={[
            { value: "", label: "All levels" },
            ...OFFICIAL_ACADEMIC_LEVEL_IDS.map((l) => ({ value: l, label: l })),
          ]}
          className="w-44"
        />
        <Select
          value={langFilter}
          onChange={(e) => setLangFilter(e.target.value)}
          options={[
            { value: "", label: "All languages" },
            { value: "es", label: "Spanish" },
            { value: "en", label: "English" },
            { value: "bilingual", label: "Bilingual" },
          ]}
          className="w-40"
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No published courses match your filters"
          description="Check back as Renacer Music Academy publishes new digital courses."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((c) => {
            const hasAccess = accessibleSet.has(c.id);
            const isRequested = requested.has(c.id);
            return (
              <Card key={c.id}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs uppercase tracking-wider text-gold-700">
                      {c.programId} · {c.academicLevelId}
                    </p>
                    <h3 className="mt-1 font-serif text-lg text-charcoal">
                      {c.title.en || c.title.es}
                    </h3>
                  </div>
                  <Badge variant={hasAccess ? "success" : "default"}>
                    {hasAccess ? "Accessible" : "Requires Approval"}
                  </Badge>
                </div>
                <p className="mt-2 text-sm text-neutral-gray">
                  {c.description.en || c.description.es || "Structured academy digital course."}
                </p>
                <div className="mt-4 flex items-center justify-between text-xs text-neutral-gray">
                  <span>
                    {c.language.toUpperCase()} · {c.estimatedDurationHours}h · {c.modality}
                  </span>
                  {hasAccess ? (
                    <Link
                      href="/student/learning"
                      className="font-medium text-gold-700 hover:underline"
                    >
                      Go to Course →
                    </Link>
                  ) : isRequested ? (
                    <Badge variant="warning">Access Requested</Badge>
                  ) : (
                    <Button size="sm" variant="outline" onClick={() => requestAccess(c.id)}>
                      Request Access
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

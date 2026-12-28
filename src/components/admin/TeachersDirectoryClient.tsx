"use client";

import * as React from "react";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import type { TeacherDocument } from "@/lib/db/models";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  Select,
  StatusIndicator,
  Table,
  type TableColumn,
} from "@/components/ui";

export function TeachersDirectoryClient({
  canCreate,
}: {
  canCreate: boolean;
}) {
  const [items, setItems] = React.useState<TeacherDocument[]>([]);
  const [nextCursor, setNextCursor] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [search, setSearch] = React.useState("");
  const [programId, setProgramId] = React.useState("");
  const [employmentStatus, setEmploymentStatus] = React.useState("");

  const fetchTeachers = React.useCallback(
    async (cursor?: string | null) => {
      if (cursor) setLoadingMore(true);
      else setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({ limit: "20" });
        if (search.trim()) params.set("search", search.trim());
        if (programId) params.set("programId", programId);
        if (employmentStatus) params.set("employmentStatus", employmentStatus);
        if (cursor) params.set("cursor", cursor);

        const res = await fetch(`/api/admin/teachers?${params.toString()}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load teachers");

        setItems((prev) => (cursor ? [...prev, ...data.items] : data.items));
        setNextCursor(data.nextCursor ?? null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load teachers");
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [search, programId, employmentStatus]
  );

  React.useEffect(() => {
    const t = setTimeout(() => fetchTeachers(null), 200);
    return () => clearTimeout(t);
  }, [fetchTeachers]);

  const columns: TableColumn<TeacherDocument>[] = [
    {
      key: "teacher",
      header: "Teacher",
      render: (row) => (
        <div>
          <Link
            href={`/admin/teachers/${row.id}`}
            className="font-medium text-charcoal hover:text-gold"
          >
            {row.fullName || row.email}
          </Link>
          <p className="text-xs text-neutral-gray">
            {row.teacherCode} · {row.email}
          </p>
        </div>
      ),
    },
    {
      key: "programs",
      header: "Assigned Programs",
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          {row.assignedProgramIds.map((p) => (
            <Badge key={p} variant="default">
              {p}
            </Badge>
          ))}
        </div>
      ),
    },
    {
      key: "employment",
      header: "Teaching Status",
      render: (row) => (
        <Badge variant={row.employmentStatus === "active" ? "success" : "warning"}>
          {row.employmentStatus}
        </Badge>
      ),
    },
    {
      key: "account",
      header: "Account",
      render: (row) => (
        <StatusIndicator
          status={row.accountStatus === "active" ? "active" : "error"}
          label={row.accountStatus}
        />
      ),
    },
    {
      key: "createdAt",
      header: "Registered",
      align: "right",
      render: (row) => (
        <span className="text-xs text-neutral-gray whitespace-nowrap">
          {new Date(row.createdAt).toLocaleDateString()}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-eyebrow text-gold mb-1">People</p>
          <h1 className="font-display text-3xl font-medium text-charcoal">
            Teacher Directory
          </h1>
          <p className="mt-1 text-sm text-neutral-gray">
            Manage academy faculty, specialties, and authorized program assignments.
          </p>
        </div>
        {canCreate && (
          <Link
            href="/admin/teachers/new"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-[2px] bg-charcoal px-4 text-xs font-semibold uppercase tracking-[0.12em] text-white hover:bg-deep-black"
          >
            <Plus className="h-4 w-4" />
            <span>Register Teacher</span>
          </Link>
        )}
      </div>

      <Card padding="md">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-gray" />
            <Input
              aria-label="Search teachers"
              placeholder="Search name, email, or teacher code..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select
            aria-label="Filter by program"
            value={programId}
            onChange={(e) => setProgramId(e.target.value)}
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
          <Select
            aria-label="Filter by teaching status"
            value={employmentStatus}
            onChange={(e) => setEmploymentStatus(e.target.value)}
            options={[
              { value: "", label: "All Teaching Statuses" },
              { value: "active", label: "Active" },
              { value: "pending", label: "Pending" },
              { value: "inactive", label: "Inactive" },
            ]}
          />
        </div>
      </Card>

      {loading ? (
        <Card padding="lg">
          <LoadingState variant="skeleton" label="Loading faculty..." />
        </Card>
      ) : error ? (
        <ErrorState
          title="Unable to load teachers"
          description={error}
          onRetry={() => fetchTeachers(null)}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No teachers registered yet"
          description="Official faculty profiles registered by administration will appear here."
          action={
            canCreate ? (
              <Link
                href="/admin/teachers/new"
                className="inline-flex h-9 items-center justify-center rounded-[2px] bg-charcoal px-4 text-xs font-semibold uppercase tracking-[0.12em] text-white"
              >
                Register First Teacher
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          <Table
            columns={columns}
            data={items}
            keyExtractor={(r) => r.id}
            caption="Registered academy teachers"
          />
          {nextCursor && (
            <div className="flex justify-center">
              <Button
                variant="secondary"
                size="sm"
                isLoading={loadingMore}
                onClick={() => fetchTeachers(nextCursor)}
              >
                Load More Teachers
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

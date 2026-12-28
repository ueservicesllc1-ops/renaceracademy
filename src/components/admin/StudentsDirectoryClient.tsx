"use client";

import * as React from "react";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import type { StudentDocument } from "@/lib/db/models";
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

export function StudentsDirectoryClient({
  canCreate,
}: {
  canCreate: boolean;
}) {
  const [items, setItems] = React.useState<StudentDocument[]>([]);
  const [nextCursor, setNextCursor] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [search, setSearch] = React.useState("");
  const [programId, setProgramId] = React.useState("");
  const [levelId, setLevelId] = React.useState("");
  const [enrollmentStatus, setEnrollmentStatus] = React.useState("");
  const [accountStatus, setAccountStatus] = React.useState("");
  const [sortDir, setSortDir] = React.useState<"desc" | "asc">("desc");

  const fetchStudents = React.useCallback(
    async (cursor?: string | null) => {
      if (cursor) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const params = new URLSearchParams();
        params.set("limit", "20");
        params.set("sortDir", sortDir);
        if (search.trim()) params.set("search", search.trim());
        if (programId) params.set("programId", programId);
        if (levelId) params.set("levelId", levelId);
        if (enrollmentStatus) params.set("enrollmentStatus", enrollmentStatus);
        if (accountStatus) params.set("accountStatus", accountStatus);
        if (cursor) params.set("cursor", cursor);

        const res = await fetch(`/api/admin/students?${params.toString()}`);
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to load students");
        }

        setItems((prev) => (cursor ? [...prev, ...data.items] : data.items));
        setNextCursor(data.nextCursor ?? null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load students");
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [search, programId, levelId, enrollmentStatus, accountStatus, sortDir]
  );

  React.useEffect(() => {
    const timer = setTimeout(() => {
      fetchStudents(null);
    }, 200);
    return () => clearTimeout(timer);
  }, [fetchStudents]);

  const clearFilters = () => {
    setSearch("");
    setProgramId("");
    setLevelId("");
    setEnrollmentStatus("");
    setAccountStatus("");
    setSortDir("desc");
  };

  const columns: TableColumn<StudentDocument>[] = [
    {
      key: "student",
      header: "Student",
      render: (row) => (
        <div>
          <Link
            href={`/admin/students/${row.id}`}
            className="font-medium text-charcoal hover:text-gold"
          >
            {row.fullName || row.email}
          </Link>
          <p className="text-xs text-neutral-gray">
            {row.studentCode} · {row.email}
          </p>
        </div>
      ),
    },
    {
      key: "program",
      header: "Programs & Level",
      render: (row) => (
        <div className="space-y-1">
          <div className="flex flex-wrap gap-1">
            {row.academicProgramIds.length > 0 ? (
              row.academicProgramIds.map((p) => (
                <Badge key={p} variant="default">
                  {p}
                </Badge>
              ))
            ) : (
              <span className="text-xs text-neutral-gray">Unassigned</span>
            )}
          </div>
          <p className="text-xs text-neutral-gray capitalize">
            Level: {row.currentAcademicLevel}
          </p>
        </div>
      ),
    },
    {
      key: "enrollmentStatus",
      header: "Enrollment",
      render: (row) => (
        <Badge variant={row.enrollmentStatus === "active" ? "success" : "gold"}>
          {row.enrollmentStatus}
        </Badge>
      ),
    },
    {
      key: "accountStatus",
      header: "Account",
      render: (row) => (
        <StatusIndicator
          status={
            row.accountStatus === "active"
              ? "active"
              : row.accountStatus === "pending"
              ? "pending"
              : "error"
          }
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
            Student Directory
          </h1>
          <p className="mt-1 text-sm text-neutral-gray">
            Search, filter, and manage registered academy students.
          </p>
        </div>
        {canCreate && (
          <Link
            href="/admin/students/new"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-[2px] bg-charcoal px-4 text-xs font-semibold uppercase tracking-[0.12em] text-white hover:bg-deep-black"
          >
            <Plus className="h-4 w-4" />
            <span>Register Student</span>
          </Link>
        )}
      </div>

      {/* Filters */}
      <Card padding="md">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-gray" />
            <Input
              aria-label="Search students by name or email"
              placeholder="Search name, email, or code..."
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
            aria-label="Filter by level"
            value={levelId}
            onChange={(e) => setLevelId(e.target.value)}
            options={[
              { value: "", label: "All Levels" },
              { value: "initiation", label: "Initiation" },
              { value: "beginner", label: "Beginner" },
              { value: "intermediate", label: "Intermediate" },
              { value: "advanced", label: "Advanced" },
              { value: "specialization", label: "Specialization" },
            ]}
          />

          <Select
            aria-label="Filter by account status"
            value={accountStatus}
            onChange={(e) => setAccountStatus(e.target.value)}
            options={[
              { value: "", label: "All Account Statuses" },
              { value: "active", label: "Active" },
              { value: "pending", label: "Pending" },
              { value: "suspended", label: "Suspended" },
              { value: "disabled", label: "Disabled" },
            ]}
          />

          <Select
            aria-label="Sort order"
            value={sortDir}
            onChange={(e) => setSortDir(e.target.value as "asc" | "desc")}
            options={[
              { value: "desc", label: "Newest First" },
              { value: "asc", label: "Oldest First" },
            ]}
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <Select
            aria-label="Filter by enrollment status"
            value={enrollmentStatus}
            onChange={(e) => setEnrollmentStatus(e.target.value)}
            className="max-w-xs"
            options={[
              { value: "", label: "All Enrollment Statuses" },
              { value: "pending", label: "Pending" },
              { value: "active", label: "Active" },
              { value: "completed", label: "Completed" },
              { value: "withdrawn", label: "Withdrawn" },
              { value: "cancelled", label: "Cancelled" },
            ]}
          />
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            Clear Filters
          </Button>
        </div>
      </Card>

      {loading ? (
        <Card padding="lg">
          <LoadingState variant="skeleton" label="Loading students..." />
        </Card>
      ) : error ? (
        <ErrorState
          title="Unable to load students"
          description={error}
          onRetry={() => fetchStudents(null)}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No students found"
          description="No student records match the current filters, or no students have been registered in Firestore yet."
          action={
            canCreate ? (
              <Link
                href="/admin/students/new"
                className="inline-flex h-9 items-center justify-center rounded-[2px] bg-charcoal px-4 text-xs font-semibold uppercase tracking-[0.12em] text-white"
              >
                Register First Student
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          <Table
            columns={columns}
            data={items}
            keyExtractor={(row) => row.id}
            caption="Registered academy students"
          />
          {nextCursor && (
            <div className="flex justify-center">
              <Button
                variant="secondary"
                size="sm"
                isLoading={loadingMore}
                onClick={() => fetchStudents(nextCursor)}
              >
                Load More Students
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

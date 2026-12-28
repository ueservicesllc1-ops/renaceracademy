"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import type { TeacherRosterStudentRow } from "@/lib/portals/portal-unification";

interface TeacherClassOption {
  id: string;
  name: string;
  code: string;
  programId: string;
  academicLevelId: string;
}

export default function TeacherMyStudentsPage() {
  const [rows, setRows] = useState<TeacherRosterStudentRow[]>([]);
  const [classes, setClasses] = useState<TeacherClassOption[]>([]);
  const [programId, setProgramId] = useState("");
  const [academicLevelId, setAcademicLevelId] = useState("");
  const [classGroupId, setClassGroupId] = useState("");
  const [enrollmentStatus, setEnrollmentStatus] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const sp = new URLSearchParams();
      if (programId) sp.set("programId", programId);
      if (academicLevelId) sp.set("academicLevelId", academicLevelId);
      if (classGroupId) sp.set("classGroupId", classGroupId);
      if (enrollmentStatus) sp.set("enrollmentStatus", enrollmentStatus);
      if (search.trim()) sp.set("search", search.trim());

      const res = await fetch(`/api/teacher/students?${sp.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to load student roster");
      setRows(json.items ?? []);
      setClasses(json.classes ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load roster");
    } finally {
      setLoading(false);
    }
  }, [programId, academicLevelId, classGroupId, enrollmentStatus, search]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Students / Mis Estudiantes"
        description="Active students assigned exclusively to your class groups, with attendance and 30-day practice metrics."
      />

      {error && (
        <Alert variant="error" title="Error">
          {error}
        </Alert>
      )}

      {/* 5-Dimension Roster Filters */}
      <Card className="p-4 grid gap-3 md:grid-cols-5">
        <Input
          placeholder="Search student name or code..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Select
          value={programId}
          onChange={(e) => setProgramId(e.target.value)}
          options={[
            { value: "", label: "All Programs" },
            { value: "piano", label: "Piano & Keyboard" },
            { value: "guitar", label: "Guitar" },
            { value: "bass", label: "Electric Bass" },
            { value: "drums", label: "Drums & Percussion" },
            { value: "singing", label: "Singing & Vocal" },
            { value: "music_production", label: "Music Production" },
          ]}
        />
        <Select
          value={academicLevelId}
          onChange={(e) => setAcademicLevelId(e.target.value)}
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
          value={classGroupId}
          onChange={(e) => setClassGroupId(e.target.value)}
          options={[
            { value: "", label: "All Class Groups" },
            ...classes.map((c) => ({ value: c.id, label: `${c.code} — ${c.name}` })),
          ]}
        />
        <Select
          value={enrollmentStatus}
          onChange={(e) => setEnrollmentStatus(e.target.value)}
          options={[
            { value: "", label: "All Statuses" },
            { value: "active", label: "Active" },
            { value: "pending", label: "Pending" },
            { value: "awaiting_payment", label: "Awaiting Payment" },
            { value: "suspended", label: "Suspended" },
          ]}
        />
      </Card>

      {loading ? (
        <Card className="p-6 text-sm text-[#777777]">Loading assigned students...</Card>
      ) : rows.length === 0 ? (
        <EmptyState
          title="No assigned students match your filters"
          description="Only students actively assigned to your authorized class groups appear here."
        />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E7E5E0] bg-[#F7F5F0] text-xs uppercase text-[#777777]">
              <tr>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Class / Program</th>
                <th className="px-4 py-3">Attendance</th>
                <th className="px-4 py-3">30-Day Practice</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E5E0]">
              {rows.map((r) => (
                <tr key={`${r.classGroupId}_${r.studentId}`} className="hover:bg-[#FAF9F6]">
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#171717]">{r.fullName}</p>
                    <p className="text-xs font-mono text-[#777777]">{r.studentCode}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <p className="font-medium text-[#171717]">{r.classGroupName}</p>
                    <p className="text-[#777777] capitalize">
                      {r.programId.replace(/_/g, " ")} &bull; {r.academicLevelId}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {r.attendanceRatePercentage !== null
                      ? `${r.attendanceRatePercentage}%`
                      : "—"}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {r.practiceMinutesLast30Days} min
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={r.enrollmentStatus === "active" ? "success" : "warning"}>
                      {r.enrollmentStatus}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right text-xs">
                    <Link
                      href={`/teacher/classes/${r.classGroupId}`}
                      className="font-medium text-[#C5A46D] hover:underline"
                    >
                      Class Workspace &rarr;
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}

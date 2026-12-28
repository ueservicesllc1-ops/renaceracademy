"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Select } from "@/components/ui/Select";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProgressBar } from "@/components/ui/ProgressBar";

interface OnboardingRow {
  studentId: string;
  studentName: string;
  studentEmail: string;
  programId: string;
  academicPeriodId: string;
  enrollmentStatus: string;
  completedMandatoryCount: number;
  totalMandatoryCount: number;
  completionPercentage: number;
  isComplete: boolean;
  updatedAt: string;
}

const PROGRAM_OPTIONS = [
  { value: "", label: "All Programs" },
  { value: "piano", label: "Piano & Keyboard" },
  { value: "guitar", label: "Acoustic & Electric Guitar" },
  { value: "bass", label: "Electric Bass" },
  { value: "drums", label: "Drums & Percussion" },
  { value: "singing", label: "Singing & Vocal Training" },
  { value: "music_production", label: "Music Production" },
];

export default function AdminOnboardingDirectoryPage() {
  const [rows, setRows] = useState<OnboardingRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [incompleteOnly, setIncompleteOnly] = useState(false);
  const [programId, setProgramId] = useState("");
  const [academicPeriodId, setAcademicPeriodId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const sp = new URLSearchParams();
      if (incompleteOnly) sp.set("incompleteOnly", "true");
      if (programId) sp.set("programId", programId);
      if (academicPeriodId.trim()) sp.set("academicPeriodId", academicPeriodId.trim());

      const res = await fetch(`/api/admin/onboarding?${sp.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed to load onboarding records");
      setRows(json.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load onboarding");
    } finally {
      setLoading(false);
    }
  }, [incompleteOnly, programId, academicPeriodId]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student Onboarding Management"
        description="Monitor real onboarding checklists, verify mandatory tasks, and resolve missing documentation."
      />

      {error && (
        <Alert variant="error" title="Error">
          {error}
        </Alert>
      )}

      <Card className="p-4">
        <div className="grid gap-3 md:grid-cols-4 items-end">
          <Select
            value={programId}
            onChange={(e) => setProgramId(e.target.value)}
            options={PROGRAM_OPTIONS}
          />
          <Input
            placeholder="Filter by Academic Period ID..."
            value={academicPeriodId}
            onChange={(e) => setAcademicPeriodId(e.target.value)}
          />
          <label className="flex items-center gap-2 text-xs text-[#171717] py-2">
            <input
              type="checkbox"
              checked={incompleteOnly}
              onChange={(e) => setIncompleteOnly(e.target.checked)}
            />
            Show incomplete onboarding only
          </label>
          <Button variant="secondary" size="sm" onClick={load}>
            Refresh
          </Button>
        </div>
      </Card>

      {loading ? (
        <Card className="p-6 text-sm text-[#777777]">Loading onboarding records...</Card>
      ) : rows.length === 0 ? (
        <EmptyState
          title="No onboarding records match your filters"
          description="Onboarding checklists are created automatically when accepted applications are converted to enrollments."
        />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E7E5E0] bg-[#F7F5F0] text-xs uppercase tracking-wider text-[#777777]">
              <tr>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Program / Period</th>
                <th className="px-4 py-3">Enrollment</th>
                <th className="px-4 py-3">Progress</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E5E0]">
              {rows.map((r) => (
                <tr key={r.studentId} className="hover:bg-[#FAF9F6]">
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#171717]">{r.studentName}</p>
                    <p className="text-xs text-[#777777]">{r.studentEmail}</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#171717]">
                    <span className="capitalize">{r.programId.replace(/_/g, " ") || "—"}</span>
                    <div className="text-[#777777]">{r.academicPeriodId || "—"}</div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={r.enrollmentStatus === "active" ? "success" : "warning"}>
                      {r.enrollmentStatus}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 min-w-[180px]">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span>{r.completionPercentage}%</span>
                      <span className="text-[#777777]">
                        {r.completedMandatoryCount}/{r.totalMandatoryCount}
                      </span>
                    </div>
                    <ProgressBar value={r.completionPercentage} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/admin/onboarding/${r.studentId}`}
                      className="text-xs font-medium text-[#C5A46D] hover:underline"
                    >
                      Manage &rarr;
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

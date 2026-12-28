"use client";

import React, { useEffect, useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import type { AcademicPolicyDocument } from "@/lib/db/academic-operations-models";

export default function AdminAcademicPoliciesPage() {
  const [policy, setPolicy] = useState<AcademicPolicyDocument | null>(null);
  const [durationsText, setDurationsText] = useState("30, 45, 60, 90, 120");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/academic-policies")
      .then((r) => r.json())
      .then((json) => {
        if (json.policy) {
          setPolicy(json.policy);
          setDurationsText(json.policy.allowedClassDurationsMinutes.join(", "));
        }
      })
      .catch(() => setError("Failed to load academic policies"));
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!policy) return;
    setSaving(true);
    setError(null);
    setSavedMsg(null);
    try {
      const parsedDurations = durationsText
        .split(",")
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isInteger(n) && n >= 15);

      const res = await fetch("/api/admin/academic-policies", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          defaultClassDurationMinutes: policy.defaultClassDurationMinutes,
          allowedClassDurationsMinutes: parsedDurations,
          defaultMaxStudentsPerClass: policy.defaultMaxStudentsPerClass,
          hardMaxStudentsPerClass: policy.hardMaxStudentsPerClass,
          absenceAlertThresholdCount: policy.absenceAlertThresholdCount,
          cancellationNoticeHours: policy.cancellationNoticeHours,
          rescheduleDeadlineHours: policy.rescheduleDeadlineHours,
          makeupEligibleAttendanceStatuses: policy.makeupEligibleAttendanceStatuses,
          makeupEligibleSessionStatuses: policy.makeupEligibleSessionStatuses,
          maxMakeupsPerPeriod: policy.maxMakeupsPerPeriod,
          makeupExpirationDays: policy.makeupExpirationDays,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Could not save policy");
      setPolicy(json.policy);
      setSavedMsg("Institutional academic policies saved and audited.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Academic Operations Policies"
        description="Configure class duration rules, maximum group capacity, cancellation/rescheduling deadlines, and makeup eligibility limits."
      />

      {error && (
        <Alert variant="error" title="Validation Error">
          {error}
        </Alert>
      )}
      {savedMsg && (
        <Alert variant="success" title="Saved">
          {savedMsg}
        </Alert>
      )}

      {!policy ? (
        <Card className="p-6 text-sm text-[#777777]">Loading policies...</Card>
      ) : (
        <form onSubmit={handleSave} className="space-y-4">
          <Card className="p-5 grid gap-4 md:grid-cols-2">
            <div>
              <label className="text-xs font-medium text-[#171717]">
                Default Class Duration (minutes)
              </label>
              <Input
                type="number"
                value={policy.defaultClassDurationMinutes}
                onChange={(e) =>
                  setPolicy({
                    ...policy,
                    defaultClassDurationMinutes: Number(e.target.value),
                  })
                }
              />
            </div>

            <div>
              <label className="text-xs font-medium text-[#171717]">
                Allowed Class Durations (comma-separated minutes)
              </label>
              <Input
                value={durationsText}
                onChange={(e) => setDurationsText(e.target.value)}
              />
            </div>

            <div>
              <label className="text-xs font-medium text-[#171717]">
                Default Max Students per Class Group
              </label>
              <Input
                type="number"
                value={policy.defaultMaxStudentsPerClass}
                onChange={(e) =>
                  setPolicy({
                    ...policy,
                    defaultMaxStudentsPerClass: Number(e.target.value),
                  })
                }
              />
            </div>

            <div>
              <label className="text-xs font-medium text-[#171717]">
                Hard Institutional Capacity Cap
              </label>
              <Input
                type="number"
                value={policy.hardMaxStudentsPerClass}
                onChange={(e) =>
                  setPolicy({
                    ...policy,
                    hardMaxStudentsPerClass: Number(e.target.value),
                  })
                }
              />
            </div>

            <div>
              <label className="text-xs font-medium text-[#171717]">
                Absence Alert Threshold (count)
              </label>
              <Input
                type="number"
                value={policy.absenceAlertThresholdCount}
                onChange={(e) =>
                  setPolicy({
                    ...policy,
                    absenceAlertThresholdCount: Number(e.target.value),
                  })
                }
              />
            </div>

            <div>
              <label className="text-xs font-medium text-[#171717]">
                Cancellation Notice Deadline (hours)
              </label>
              <Input
                type="number"
                value={policy.cancellationNoticeHours}
                onChange={(e) =>
                  setPolicy({
                    ...policy,
                    cancellationNoticeHours: Number(e.target.value),
                  })
                }
              />
            </div>

            <div>
              <label className="text-xs font-medium text-[#171717]">
                Rescheduling Deadline (hours)
              </label>
              <Input
                type="number"
                value={policy.rescheduleDeadlineHours}
                onChange={(e) =>
                  setPolicy({
                    ...policy,
                    rescheduleDeadlineHours: Number(e.target.value),
                  })
                }
              />
            </div>

            <div>
              <label className="text-xs font-medium text-[#171717]">
                Max Makeups Allowed per Academic Period
              </label>
              <Input
                type="number"
                value={policy.maxMakeupsPerPeriod}
                onChange={(e) =>
                  setPolicy({
                    ...policy,
                    maxMakeupsPerPeriod: Number(e.target.value),
                  })
                }
              />
            </div>

            <div>
              <label className="text-xs font-medium text-[#171717]">
                Makeup Request Expiration Window (days)
              </label>
              <Input
                type="number"
                value={policy.makeupExpirationDays}
                onChange={(e) =>
                  setPolicy({
                    ...policy,
                    makeupExpirationDays: Number(e.target.value),
                  })
                }
              />
            </div>
          </Card>

          <div className="flex justify-end">
            <Button type="submit" variant="gold" disabled={saving}>
              {saving ? "Saving..." : "Save Academic Policies"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

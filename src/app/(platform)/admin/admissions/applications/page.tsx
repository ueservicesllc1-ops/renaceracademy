import Link from "next/link";
import { requirePermission } from "@/lib/auth/server-auth";
import { listApplications } from "@/lib/db/repositories/admissions-lifecycle.repository";
import { computeAdmissionsMetrics } from "@/lib/admissions/lifecycle-engine";
import { Badge, Card, EmptyState, PageHeader, StatCard } from "@/components/ui";

export default async function AdminAdmissionsApplicationsPage() {
  await requirePermission("admissions:read");
  const applications = await listApplications();
  const metrics = computeAdmissionsMetrics(applications);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageHeader
          eyebrow="Admissions"
          title="Applications Management"
          description="Review incoming student applications, schedule interviews/auditions, record decisions, and initiate enrollments."
        />
        <Link
          href="/admin/admissions/settings"
          className="inline-flex h-10 items-center rounded-[2px] border border-charcoal px-4 text-xs font-semibold uppercase tracking-[0.12em] text-charcoal"
        >
          Admissions Settings
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Applications"
          value={String(metrics.totalApplications)}
          helper={`${metrics.byStatus.submitted} newly submitted`}
          accent
        />
        <StatCard
          label="Accepted"
          value={String(metrics.acceptedCount)}
          helper={
            metrics.acceptanceRatePercentage !== null
              ? `${metrics.acceptanceRatePercentage}% of decided (${metrics.acceptedCount + metrics.rejectedCount})`
              : "No decided applications yet"
          }
        />
        <StatCard
          label="Waitlisted"
          value={String(metrics.waitlistedCount)}
          helper={`${metrics.byStatus.under_review} under review`}
        />
        <StatCard
          label="Rejected"
          value={String(metrics.rejectedCount)}
          helper={`${metrics.byStatus.withdrawn} withdrawn`}
        />
      </div>

      {applications.length === 0 ? (
        <EmptyState
          title="No applications received yet"
          description="Applications submitted via /admissions/apply will appear here for review."
        />
      ) : (
        <div className="space-y-3">
          {applications.map((app) => (
            <Card key={app.id}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <Link
                    href={`/admin/admissions/applications/${app.id}`}
                    className="font-medium text-charcoal hover:text-gold-700 hover:underline"
                  >
                    {app.trackingCode} — {app.fullLegalName}
                  </Link>
                  <p className="text-xs text-neutral-gray">
                    {app.email} · Program: {app.programId} ({app.preferredModality}) · Submitted{" "}
                    {app.submittedAt.slice(0, 10)}
                    {app.isMinor ? " · Minor (Guardian Consent)" : ""}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Badge variant={app.status === "accepted" ? "success" : "gold"}>
                    {app.status.replace(/_/g, " ")}
                  </Badge>
                  <Link
                    href={`/admin/admissions/applications/${app.id}/review`}
                    className="text-xs font-medium text-gold-700 hover:underline"
                  >
                    Review →
                  </Link>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

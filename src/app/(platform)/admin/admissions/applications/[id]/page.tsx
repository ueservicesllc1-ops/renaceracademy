import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth/server-auth";
import {
  getApplicationById,
  listAdmissionDocuments,
  listApplicationInterviews,
  listApplicationStatusHistory,
} from "@/lib/db/repositories/admissions-lifecycle.repository";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";
import { ApproveAndSendPaymentLinkCard } from "@/components/admin/ApproveAndSendPaymentLinkCard";

export default async function AdminApplicationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission("admissions:read");
  const { id } = await params;
  const app = await getApplicationById(id);
  if (!app) notFound();

  const [documents, interviews, history] = await Promise.all([
    listAdmissionDocuments(id),
    listApplicationInterviews(id),
    listApplicationStatusHistory(id),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageHeader
          eyebrow={`Application ${app.trackingCode}`}
          title={app.fullLegalName}
          description={`${app.email} · ${app.programId} · ${app.preferredModality} · ${app.preferredAcademicLevel}`}
        />
        <div className="flex gap-2">
          <Link
            href={`/admin/admissions/applications/${id}/review`}
            className="inline-flex h-10 items-center rounded-[2px] bg-charcoal px-4 text-xs font-semibold uppercase tracking-[0.12em] text-white"
          >
            Review & Decision
          </Link>
          <Link
            href="/admin/admissions/applications"
            className="inline-flex h-10 items-center rounded-[2px] border border-charcoal px-4 text-xs font-semibold uppercase tracking-[0.12em] text-charcoal"
          >
            Back
          </Link>
        </div>
      </div>

      <ApproveAndSendPaymentLinkCard
        applicationId={app.id}
        applicantEmail={app.email}
        currentStatus={app.status}
      />

      <Card>
        <div className="grid gap-4 text-sm md:grid-cols-3">
          <div>
            <p className="text-xs uppercase text-neutral-gray">Status</p>
            <div className="mt-1">
              <Badge variant={app.status === "accepted" ? "success" : "gold"}>
                {app.status.replace(/_/g, " ")}
              </Badge>
            </div>
          </div>
          <div>
            <p className="text-xs uppercase text-neutral-gray">Date of Birth</p>
            <p className="mt-1 font-medium text-charcoal">
              {app.dateOfBirth} {app.isMinor ? "(Minor)" : ""}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase text-neutral-gray">Location</p>
            <p className="mt-1 font-medium text-charcoal">
              {app.residentialAddress}, {app.country}
            </p>
          </div>
        </div>
        {app.guardian && (
          <div className="mt-4 border-t border-border-gray pt-4 text-sm">
            <p className="text-xs uppercase text-neutral-gray">Parent / Guardian</p>
            <p className="mt-1 font-medium text-charcoal">
              {app.guardian.fullName} ({app.guardian.relationship}) · {app.guardian.email} · {app.guardian.phone}
            </p>
          </div>
        )}
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <h3 className="mb-3 font-serif text-lg text-charcoal">
            Documents ({documents.length})
          </h3>
          {documents.length === 0 ? (
            <EmptyState
              title="No documents attached"
              description="Identity, guardian authorization, or audition files registered via B2 appear here."
            />
          ) : (
            <div className="space-y-2 text-sm">
              {documents.map((d) => (
                <div key={d.id} className="flex justify-between rounded border border-border-gray p-3">
                  <span>{d.fileName} ({d.documentType.replace(/_/g, " ")})</span>
                  <Badge variant={d.status === "approved" ? "success" : "default"}>
                    {d.status.replace(/_/g, " ")}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <h3 className="mb-3 font-serif text-lg text-charcoal">
            Interviews & Auditions ({interviews.length})
          </h3>
          {interviews.length === 0 ? (
            <EmptyState
              title="No interviews or auditions scheduled"
              description="Scheduled appointments and evaluator notes appear here."
            />
          ) : (
            <div className="space-y-2 text-sm">
              {interviews.map((i) => (
                <div key={i.id} className="rounded border border-border-gray p-3">
                  <p className="font-medium text-charcoal">
                    {i.appointmentType.toUpperCase()} · {i.scheduledAtUtc.slice(0, 16)}
                  </p>
                  <p className="text-xs text-neutral-gray">
                    Evaluator: {i.assignedEvaluatorUid} · {i.status}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card>
        <h3 className="mb-3 font-serif text-lg text-charcoal">
          Application Status History ({history.length})
        </h3>
        <div className="space-y-2 text-sm">
          {history.map((h) => (
            <div key={h.id} className="flex justify-between rounded border border-border-gray p-3">
              <span>
                {h.fromStatus ?? "new"} → <strong>{h.toStatus}</strong> ({h.reason})
              </span>
              <span className="text-xs text-neutral-gray">{h.createdAt.slice(0, 10)}</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { checkUserPermission, requirePermission } from "@/lib/auth/server-auth";
import { getApplicationById } from "@/lib/db/repositories/admissions-lifecycle.repository";
import { PageHeader } from "@/components/ui";
import { ApplicationReviewClient } from "@/components/admissions/ApplicationReviewClient";

export default async function AdminApplicationReviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("admissions:read");
  const canDecide = checkUserPermission(user, "admissions:decide");
  const { id } = await params;
  const app = await getApplicationById(id);
  if (!app) notFound();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader
          eyebrow="Academic Admissions Review"
          title={`Review: ${app.fullLegalName} (${app.trackingCode})`}
          description="Record academic review notes, transition application status, or convert an accepted application into an enrollment."
        />
        <Link
          href={`/admin/admissions/applications/${id}`}
          className="text-sm text-gold-700 hover:underline"
        >
          ← Back to Dossier
        </Link>
      </div>
      <ApplicationReviewClient application={app} canDecide={canDecide} />
    </div>
  );
}

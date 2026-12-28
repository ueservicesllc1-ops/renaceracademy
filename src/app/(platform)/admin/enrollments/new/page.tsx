import Link from "next/link";
import { requirePermission } from "@/lib/auth/server-auth";
import { Card, PageHeader } from "@/components/ui";

export default async function AdminNewEnrollmentPage() {
  await requirePermission("enrollments:write");

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader
          eyebrow="Academic Management"
          title="New Enrollment"
          description="Initiate a formal enrollment either from an accepted admission application or directly for an existing student."
        />
        <Link href="/admin/enrollments" className="text-sm text-gold-700 hover:underline">
          ← Back to Enrollments
        </Link>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <h3 className="font-serif text-lg text-charcoal">
            From Accepted Admission Application
          </h3>
          <p className="mt-2 text-sm text-neutral-gray">
            Open an accepted application&apos;s Review page to atomically create the student profile, billing account with pricing snapshot, enrollment, and onboarding checklist.
          </p>
          <Link
            href="/admin/admissions/applications"
            className="mt-4 inline-block text-xs font-medium text-gold-700 hover:underline"
          >
            Go to Applications →
          </Link>
        </Card>
        <Card>
          <h3 className="font-serif text-lg text-charcoal">
            Existing Student Enrollment / Renewal
          </h3>
          <p className="mt-2 text-sm text-neutral-gray">
            Manage renewals, program transfers, and academic period enrollments in the Enrollments ledger.
          </p>
          <Link
            href="/admin/enrollments"
            className="mt-4 inline-block text-xs font-medium text-gold-700 hover:underline"
          >
            Open Enrollments Ledger →
          </Link>
        </Card>
      </div>
    </div>
  );
}

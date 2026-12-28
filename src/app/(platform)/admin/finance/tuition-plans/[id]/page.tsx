import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth/server-auth";
import { getTuitionPlanById } from "@/lib/db/repositories/finance.repository";
import { formatCents } from "@/lib/finance/billing-engine";
import { Badge, Card, PageHeader } from "@/components/ui";

export default async function TuitionPlanDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission("finance:read");
  const { id } = await params;
  const plan = await getTuitionPlanById(id);
  if (!plan) notFound();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader
          eyebrow="Tuition Plan"
          title={`${plan.code} — ${plan.name}`}
          description={`Program: ${plan.programId} · Modality: ${plan.modality} · Effective: ${plan.effectiveDate}`}
        />
        <Link href="/admin/finance/tuition-plans" className="text-sm text-gold-700 hover:underline">
          ← Back to Tuition Plans
        </Link>
      </div>
      <Card>
        <div className="grid gap-4 md:grid-cols-4">
          <div>
            <p className="text-xs uppercase text-neutral-gray">Enrollment Fee</p>
            <p className="mt-1 font-serif text-xl text-charcoal">
              {formatCents(plan.enrollmentFeeCents, plan.currency)}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase text-neutral-gray">Monthly Tuition</p>
            <p className="mt-1 font-serif text-xl text-charcoal">
              {formatCents(plan.monthlyTuitionCents, plan.currency)}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase text-neutral-gray">Billing Frequency</p>
            <p className="mt-1 font-medium text-charcoal">{plan.billingFrequency}</p>
          </div>
          <div>
            <p className="text-xs uppercase text-neutral-gray">Status</p>
            <div className="mt-1">
              <Badge variant={plan.status === "active" ? "success" : "default"}>
                {plan.status}
              </Badge>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}

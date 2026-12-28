import { requirePermission } from "@/lib/auth/server-auth";
import { getAdmissionsSettings } from "@/lib/db/repositories/admissions-lifecycle.repository";
import { Badge, Card, PageHeader } from "@/components/ui";

export default async function AdminAdmissionsSettingsPage() {
  await requirePermission("admissions:read");
  const settings = await getAdmissionsSettings();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admissions"
        title="Admissions & Onboarding Settings"
        description="Institutional rules governing application intake, payment activation policy, and mandatory onboarding steps."
      />

      <Card>
        <div className="grid gap-4 md:grid-cols-2 text-sm">
          <div>
            <p className="text-xs uppercase text-neutral-gray">Public Applications</p>
            <div className="mt-1">
              <Badge variant={settings.applicationsOpen ? "success" : "error"}>
                {settings.applicationsOpen ? "Open" : "Closed"}
              </Badge>
            </div>
          </div>
          <div>
            <p className="text-xs uppercase text-neutral-gray">
              Payment Requirement Before Activation
            </p>
            <div className="mt-1">
              <Badge variant="gold">
                {settings.requirePaymentBeforeActivation
                  ? "Required by Policy"
                  : "Flexible"}
              </Badge>
            </div>
          </div>
        </div>
        <div className="mt-6 border-t border-border-gray pt-4">
          <p className="text-xs uppercase text-neutral-gray mb-2">
            Mandatory Onboarding Checklist Steps ({settings.mandatoryOnboardingTasks.length})
          </p>
          <div className="flex flex-wrap gap-2">
            {settings.mandatoryOnboardingTasks.map((task) => (
              <Badge key={task} variant="default">
                {task.replace(/_/g, " ")}
              </Badge>
            ))}
          </div>
        </div>
      </Card>
    </div>
  );
}

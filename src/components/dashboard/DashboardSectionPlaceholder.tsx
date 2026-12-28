"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ROLE_PORTALS, type PlatformRole } from "@/config/navigation";
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  useNotifications,
} from "@/components/ui";
import { DashboardIcon } from "./DashboardIcon";

export function DashboardSectionPlaceholder({
  role,
  sectionSlug,
}: {
  role: PlatformRole;
  sectionSlug: string;
}) {
  const portal = ROLE_PORTALS[role];
  const { notify } = useNotifications();
  const targetHref = `${portal.basePath}/${sectionSlug}`;
  const navItem = portal.navigation.find((item) => item.href === targetHref);

  const title =
    navItem?.label ??
    sectionSlug
      .split("-")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <p className="text-eyebrow text-gold">{portal.portalLabel}</p>
            <Badge variant="default">Pending Backend</Badge>
          </div>
          <h1 className="font-display text-3xl font-medium text-charcoal">
            {title}
          </h1>
          <p className="mt-1 text-sm text-neutral-gray">
            {navItem?.description ??
              "Structured module workspace ready for business logic and data integration."}
          </p>
        </div>

        <Link
          href={portal.basePath}
          className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-charcoal hover:text-gold"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Overview</span>
        </Link>
      </div>

      <Alert variant="info">
        This navigation route is wired into the {portal.portalLabel} shell. Full
        CRUD operations, data tables, and Firebase security rules for{" "}
        <strong className="text-charcoal">{title}</strong> will be implemented
        in later development phases.
      </Alert>

      <Card padding="lg">
        <EmptyState
          icon={<DashboardIcon name={navItem?.icon ?? "LayoutDashboard"} className="h-5 w-5" />}
          title={`${title} Workspace`}
          description="The visual shell, responsive sidebar, breadcrumbs, and typography hierarchy for this section are ready. Live academic data will appear here once backend modules are connected."
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                notify({
                  tone: "info",
                  title: `${title} — Pending implementation`,
                  message:
                    "This action is reserved for the upcoming business logic phase.",
                })
              }
            >
              Check Implementation Status
            </Button>
          }
        />
      </Card>
    </div>
  );
}

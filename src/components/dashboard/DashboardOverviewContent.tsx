"use client";

import * as React from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  LoadingState,
  Modal,
  Pagination,
  ProgressBar,
  StatCard,
  StatusIndicator,
  Table,
  Tabs,
  useNotifications,
  type StatusTone,
  type TableColumn,
} from "@/components/ui";
import { ROLE_PORTALS, type PlatformRole } from "@/config/navigation";

interface SampleRow {
  id: string;
  primary: string;
  secondary: string;
  modality: string;
  status: StatusTone;
  statusLabel: string;
}

const ROLE_STATS: Record<
  PlatformRole,
  Array<{ label: string; value: string; helper: string; accent?: boolean }>
> = {
  admin: [
    { label: "Active Programs", value: "6", helper: "Official academic tracks", accent: true },
    { label: "Enrolled Students", value: "—", helper: "Pending Firestore integration" },
    { label: "Active Faculty", value: "—", helper: "Pending directory connection" },
    { label: "Scheduled Sessions", value: "—", helper: "Pending scheduling module" },
  ],
  teacher: [
    { label: "Assigned Students", value: "—", helper: "Pending roster sync", accent: true },
    { label: "Weekly Classes", value: "—", helper: "In-person & online studios" },
    { label: "Assignments to Review", value: "—", helper: "Pending submission queue" },
    { label: "Upcoming Assessments", value: "—", helper: "Term evaluations" },
  ],
  student: [
    { label: "Academic Program", value: "Placeholder", helper: "Assigned upon enrollment", accent: true },
    { label: "Current Level", value: "Level 01", helper: "Foundations roadmap preview" },
    { label: "Next Studio Class", value: "—", helper: "Pending schedule sync" },
    { label: "Virtual Modules", value: "0 / 8", helper: "Preview progress tracker" },
  ],
  parent: [
    { label: "Linked Students", value: "—", helper: "Pending family linking", accent: true },
    { label: "Attendance Rate", value: "—", helper: "Term summary preview" },
    { label: "Upcoming Classes", value: "—", helper: "Combined family schedule" },
    { label: "Account Balance", value: "—", helper: "Pending finance integration" },
  ],
};

const SAMPLE_ROWS: SampleRow[] = [
  {
    id: "row-1",
    primary: "Piano — Foundations Track",
    secondary: "Keyboard Studies [Placeholder Record]",
    modality: "In-Person",
    status: "active",
    statusLabel: "Structured",
  },
  {
    id: "row-2",
    primary: "Guitar — Intermediate Track",
    secondary: "Strings & Contemporary [Placeholder Record]",
    modality: "Hybrid",
    status: "pending",
    statusLabel: "Preview",
  },
  {
    id: "row-3",
    primary: "Singing — Vocal Technique",
    secondary: "Vocal Studies [Placeholder Record]",
    modality: "Online",
    status: "active",
    statusLabel: "Structured",
  },
  {
    id: "row-4",
    primary: "Music Production — Studio Lab",
    secondary: "Audio & Media [Placeholder Record]",
    modality: "Online",
    status: "warning",
    statusLabel: "Pending Data",
  },
];

export function DashboardOverviewContent({ role }: { role: PlatformRole }) {
  const portal = ROLE_PORTALS[role];
  const { notify } = useNotifications();
  const [page, setPage] = React.useState(1);
  const [modalOpen, setModalOpen] = React.useState(false);
  const [confirmOpen, setConfirmOpen] = React.useState(false);

  const pageSize = 2;
  const totalPages = Math.ceil(SAMPLE_ROWS.length / pageSize);
  const pagedRows = SAMPLE_ROWS.slice((page - 1) * pageSize, page * pageSize);

  const columns: TableColumn<SampleRow>[] = [
    {
      key: "primary",
      header: "Academic Item",
      render: (row) => (
        <div>
          <p className="font-medium text-charcoal">{row.primary}</p>
          <p className="text-xs text-neutral-gray">{row.secondary}</p>
        </div>
      ),
    },
    {
      key: "modality",
      header: "Modality",
      render: (row) => <Badge variant="default">{row.modality}</Badge>,
    },
    {
      key: "status",
      header: "State",
      render: (row) => (
        <StatusIndicator status={row.status} label={row.statusLabel} />
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-eyebrow text-gold mb-1.5">{portal.portalLabel}</p>
          <h1 className="font-display text-3xl font-medium text-charcoal">
            {portal.title} Overview
          </h1>
          <p className="mt-1 text-sm text-neutral-gray">
            Visual dashboard shell and reusable interface components for the{" "}
            {portal.portalLabel.toLowerCase()}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setConfirmOpen(true)}
          >
            Confirm Dialog Demo
          </Button>
          <Button variant="primary" size="sm" onClick={() => setModalOpen(true)}>
            Primary Action (Preview)
          </Button>
        </div>
      </div>

      <Alert variant="gold" title="Visual Architecture Phase (Phase 01)">
        This {portal.portalLabel} establishes navigation, layout responsiveness,
        and component patterns. Authentication, role enforcement, and live
        Firebase data operations will be implemented in subsequent phases.
      </Alert>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {ROLE_STATS[role].map((stat) => (
          <StatCard
            key={stat.label}
            label={stat.label}
            value={stat.value}
            helper={stat.helper}
            accent={stat.accent}
          />
        ))}
      </div>

      {/* Main Grid: Table + Progress */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-4">
          <Card padding="md">
            <CardHeader>
              <div>
                <CardTitle>Structured Records Preview</CardTitle>
                <p className="mt-0.5 text-xs text-neutral-gray">
                  Demonstrates responsive Table, StatusIndicator, Badge, and
                  Pagination components.
                </p>
              </div>
              <Badge variant="gold">Sample Data</Badge>
            </CardHeader>

            <Table
              columns={columns}
              data={pagedRows}
              keyExtractor={(row) => row.id}
              caption="Sample academic records"
            />

            <Pagination
              currentPage={page}
              totalPages={totalPages}
              onPageChange={setPage}
              className="mt-4"
            />
          </Card>
        </div>

        <div className="lg:col-span-4 space-y-6">
          <Card padding="md">
            <CardHeader>
              <CardTitle>Module Readiness</CardTitle>
            </CardHeader>
            <div className="space-y-4">
              <ProgressBar
                label="Visual Design System"
                value={100}
                tone="gold"
              />
              <ProgressBar
                label="Role Navigation Shell"
                value={100}
                tone="charcoal"
              />
              <ProgressBar
                label="Backend & Security Phases"
                value={0}
                tone="success"
              />
            </div>
          </Card>
        </div>
      </div>

      {/* System States Showcase */}
      <Card padding="md">
        <CardHeader>
          <div>
            <CardTitle>Reusable Interface States</CardTitle>
            <p className="mt-0.5 text-xs text-neutral-gray">
              Interactive Tabs previewing standardized Loading, Empty, and Error
              states shared across all portals.
            </p>
          </div>
        </CardHeader>

        <Tabs
          tabs={[
            {
              id: "empty",
              label: "Empty State",
              content: (
                <EmptyState
                  title="No live records connected yet"
                  description="Once Firestore collections are linked in a future phase, live academic records will populate here automatically."
                  action={
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        notify({
                          tone: "info",
                          title: "Backend connection pending",
                          message: "Data operations are scheduled for the Firebase phase.",
                        })
                      }
                    >
                      Learn More
                    </Button>
                  }
                />
              ),
            },
            {
              id: "loading",
              label: "Loading State",
              content: (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  <LoadingState label="Synchronizing academic schedule..." />
                  <div className="p-4">
                    <LoadingState variant="skeleton" />
                  </div>
                </div>
              ),
            },
            {
              id: "error",
              label: "Error State",
              content: (
                <ErrorState
                  title="Sample Error Handling Pattern"
                  description="Demonstrates the unified institutional error state with retry affordance."
                  onRetry={() =>
                    notify({
                      tone: "success",
                      title: "Retry handler invoked",
                      message: "Interactive retry callback is working properly.",
                    })
                  }
                />
              ),
            },
          ]}
        />
      </Card>

      {/* Interactive Modal Demo */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Action Pending Backend Integration"
        description={`${portal.portalLabel} — Phase 01 UI Foundation`}
        footer={
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setModalOpen(false);
              notify({
                tone: "info",
                title: "Modal interaction verified",
                message: "Backend mutation logic will be wired in upcoming phases.",
              });
            }}
          >
            Close Preview
          </Button>
        }
      >
        <p className="leading-relaxed text-neutral-gray">
          This modal demonstrates the standardized dialog component used across
          administrative, faculty, student, and parent workflows. Business logic
          and database writes are intentionally deferred to later phases.
        </p>
      </Modal>

      {/* Interactive Confirmation Dialog Demo */}
      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() =>
          notify({
            tone: "success",
            title: "Confirmation dialog verified",
            message: "No data was modified (UI foundation preview).",
          })
        }
        title="Confirm Preview Action?"
        description="This confirmation dialog verifies accessible modal focus, backdrop handling, and destructive/standard action patterns."
        confirmLabel="Confirm Preview"
      />
    </div>
  );
}

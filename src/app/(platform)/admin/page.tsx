import Link from "next/link";
import {
  BookOpen,
  ClipboardCheck,
  ClipboardList,
  GraduationCap,
  Layers,
  UserPlus,
  Users,
} from "lucide-react";
import { requireRoles } from "@/lib/auth/server-auth";
import { ADMIN_PORTAL_ROLES, ROLE_LABELS } from "@/lib/auth/roles";
import { hasPermission } from "@/lib/auth/permissions";
import { getAdminDashboardOverview } from "@/lib/db/repositories/dashboard.repository";
import {
  Alert,
  Badge,
  Card,
  CardHeader,
  CardTitle,
  EmptyState,
  StatCard,
  Table,
  type TableColumn,
} from "@/components/ui";
import type { AuditLogDocument } from "@/lib/db/models";

export default async function AdminOverviewPage() {
  const user = await requireRoles(ADMIN_PORTAL_ROLES);
  const overview = await getAdminDashboardOverview(user);
  const today = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date());

  const quickActions = [
    {
      label: "Register Student",
      href: "/admin/students/new",
      icon: UserPlus,
      show: hasPermission(user.role, "students:write"),
    },
    {
      label: "Register Teacher",
      href: "/admin/teachers/new",
      icon: GraduationCap,
      show: hasPermission(user.role, "teachers:write"),
    },
    {
      label: "Create Enrollment",
      href: "/admin/enrollments",
      icon: ClipboardCheck,
      show: hasPermission(user.role, "enrollments:write"),
    },
    {
      label: "Manage Programs",
      href: "/admin/programs",
      icon: BookOpen,
      show: hasPermission(user.role, "programs:read"),
    },
    {
      label: "Academic Levels",
      href: "/admin/academic-levels",
      icon: Layers,
      show: hasPermission(user.role, "academic_levels:read"),
    },
    {
      label: "View Admissions",
      href: "/admin/admissions",
      icon: ClipboardList,
      show: hasPermission(user.role, "admissions:read"),
    },
    {
      label: "Institutional Users",
      href: "/admin/users",
      icon: Users,
      show: hasPermission(user.role, "users:read"),
    },
  ].filter((a) => a.show);

  const auditColumns: TableColumn<AuditLogDocument>[] = [
    {
      key: "action",
      header: "Action",
      render: (row) => <Badge variant="gold">{row.action}</Badge>,
    },
    {
      key: "summary",
      header: "Summary",
      render: (row) => <span className="text-sm text-charcoal">{row.summary}</span>,
    },
    {
      key: "target",
      header: "Target",
      render: (row) => (
        <span className="text-xs text-neutral-gray">
          {row.targetCollection}/{row.targetId.slice(0, 12)}
        </span>
      ),
    },
    {
      key: "createdAt",
      header: "Timestamp",
      align: "right",
      render: (row) => (
        <span className="text-xs text-neutral-gray whitespace-nowrap">
          {new Date(row.createdAt).toLocaleString()}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* A. Welcome Section */}
      <div className="flex flex-col gap-4 border-b border-border-gray pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-eyebrow text-gold mb-1.5">{today}</p>
          <h1 className="font-display text-3xl font-medium text-charcoal">
            Welcome, {user.fullName}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Badge variant="dark">{ROLE_LABELS[user.role].en}</Badge>
            <Badge variant="default">{user.email}</Badge>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {hasPermission(user.role, "students:write") && (
            <Link
              href="/admin/students/new"
              className="inline-flex h-10 items-center justify-center rounded-[2px] bg-charcoal px-4 text-xs font-semibold uppercase tracking-[0.12em] text-white hover:bg-deep-black"
            >
              Register Student
            </Link>
          )}
          {hasPermission(user.role, "enrollments:write") && (
            <Link
              href="/admin/enrollments"
              className="inline-flex h-10 items-center justify-center rounded-[2px] border border-gold bg-gold px-4 text-xs font-semibold uppercase tracking-[0.12em] text-deep-black hover:bg-gold-hover"
            >
              Enrollments
            </Link>
          )}
        </div>
      </div>

      {!overview.configured && (
        <Alert variant="warning" title="Firebase Admin Credentials Pending">
          Add your Firebase Service Account credentials to <code>.env.local</code>{" "}
          (or run Firebase Emulators) to load live institutional metrics from
          Cloud Firestore.
        </Alert>
      )}

      {overview.error && (
        <Alert variant="error" title="Firestore Query Error">
          {overview.error}
        </Alert>
      )}

      {/* B. Institutional Metrics (Real Firestore Counts Only) */}
      <section aria-label="Institutional metrics">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total Registered Students"
            value={overview.stats.totalStudents}
            helper="Firestore students collection"
            accent
          />
          <StatCard
            label="Active Students"
            value={overview.stats.activeStudents}
            helper="Account status: active"
          />
          <StatCard
            label="Pending Admissions"
            value={overview.stats.pendingAdmissions}
            helper="Awaiting administrative review"
          />
          <StatCard
            label="Suspended Students"
            value={overview.stats.suspendedStudents}
            helper="Account status: suspended"
          />
          <StatCard
            label="Total Registered Teachers"
            value={overview.stats.totalTeachers}
            helper="Firestore teachers collection"
          />
          <StatCard
            label="Active Teachers"
            value={overview.stats.activeTeachers}
            helper="Employment status: active"
          />
          <StatCard
            label="Active Academic Programs"
            value={overview.stats.activePrograms}
            helper="Official catalog status: active"
            accent
          />
          <StatCard
            label="Current Active Enrollments"
            value={overview.stats.activeEnrollments}
            helper="Enrollment status: active"
          />
          <StatCard
            label="Active Class Groups"
            value={overview.stats.activeClassGroups}
            helper="Class status: active"
            accent
          />
          <StatCard
            label="Classes Scheduled Today"
            value={overview.stats.sessionsToday}
            helper="Sessions matching today's date"
          />
          <StatCard
            label="Upcoming Sessions"
            value={overview.stats.upcomingSessions}
            helper="Session status: scheduled"
          />
          <StatCard
            label="Recorded Attendance"
            value={overview.stats.recordedAttendance}
            helper="Verified attendance entries"
          />
        </div>
      </section>

      {/* D. Quick Actions */}
      <Card padding="md">
        <CardHeader>
          <CardTitle>Quick Administrative Actions</CardTitle>
        </CardHeader>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {quickActions.map((action) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.href}
                href={action.href}
                className="flex items-center gap-3 rounded-[2px] border border-border-gray bg-ivory/60 px-4 py-3 text-sm font-medium text-charcoal transition-colors hover:border-gold hover:bg-white"
              >
                <Icon className="h-4 w-4 shrink-0 text-gold" />
                <span>{action.label}</span>
              </Link>
            );
          })}
        </div>
      </Card>

      {/* C. Recent Activity (Permission-Gated) */}
      <Card padding="md">
        <CardHeader>
          <div>
            <CardTitle>Recent Institutional Activity</CardTitle>
            <p className="mt-0.5 text-xs text-neutral-gray">
              Live audit log entries recorded by trusted server operations.
            </p>
          </div>
          {overview.canViewAuditLogs && (
            <Badge variant="default">auditLogs</Badge>
          )}
        </CardHeader>

        {!overview.canViewAuditLogs ? (
          <EmptyState
            title="Audit Activity Restricted"
            description="Your current administrative role does not include audit log visibility."
          />
        ) : overview.recentActivity.length === 0 ? (
          <EmptyState
            title="No Institutional Activity Yet"
            description="Registrations, enrollment updates, program edits, and account status changes will appear here automatically."
          />
        ) : (
          <Table
            columns={auditColumns}
            data={overview.recentActivity}
            keyExtractor={(row) => row.id}
            caption="Recent institutional audit activity"
          />
        )}
      </Card>
    </div>
  );
}

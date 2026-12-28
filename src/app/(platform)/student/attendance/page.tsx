import { requireRoles } from "@/lib/auth/server-auth";
import { getStudentAttendanceWithSummary } from "@/lib/db/repositories/attendance.repository";
import {
  Badge,
  Card,
  CardHeader,
  CardTitle,
  EmptyState,
  StatCard,
  Table,
  type TableColumn,
} from "@/components/ui";
import type { AttendanceDocument } from "@/lib/db/operations-models";

export default async function StudentAttendancePage() {
  const user = await requireRoles(["student", "super_admin"]);
  const { records, summary } = await getStudentAttendanceWithSummary(
    user.uid
  ).catch(() => ({
    records: [] as AttendanceDocument[],
    summary: {
      totalEligibleRecorded: 0,
      present: 0,
      late: 0,
      excused: 0,
      absent: 0,
      attendancePercentage: null,
    },
  }));

  const cols: TableColumn<AttendanceDocument>[] = [
    { key: "date", header: "Date", render: (r) => <span>{r.scheduledDate}</span> },
    { key: "program", header: "Program", render: (r) => <Badge variant="default">{r.programId}</Badge> },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <Badge
          variant={
            r.status === "present"
              ? "success"
              : r.status === "absent"
              ? "error"
              : "warning"
          }
        >
          {r.status}
        </Badge>
      ),
    },
    { key: "reason", header: "Note", render: (r) => <span className="text-xs text-neutral-gray">{r.reason || "—"}</span> },
  ];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-eyebrow text-gold mb-1">Student Portal</p>
        <h1 className="font-display text-3xl font-medium text-charcoal">
          My Attendance
        </h1>
        <p className="mt-1 text-sm text-neutral-gray">
          Calculated strictly from eligible recorded sessions (cancelled and
          rescheduled sessions never count as absences).
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          label="Attendance Rate"
          value={
            summary.attendancePercentage !== null
              ? `${summary.attendancePercentage}%`
              : "—"
          }
          accent
        />
        <StatCard label="Present" value={summary.present} />
        <StatCard label="Late" value={summary.late} />
        <StatCard label="Excused" value={summary.excused} />
        <StatCard label="Absent" value={summary.absent} />
      </div>

      <Card padding="md">
        <CardHeader>
          <CardTitle>Attendance History</CardTitle>
        </CardHeader>
        {records.length === 0 ? (
          <EmptyState
            title="No attendance records yet"
            description="Your verified session attendance records will appear here once classes begin."
          />
        ) : (
          <Table
            columns={cols}
            data={records}
            keyExtractor={(r) => r.id}
            caption="Personal attendance history"
          />
        )}
      </Card>
    </div>
  );
}

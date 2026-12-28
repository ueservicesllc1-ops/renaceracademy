import type {
  AttendanceDocument,
  ClassSessionStatus,
} from "@/lib/db/operations-models";

export interface AttendanceSummary {
  totalEligibleRecorded: number;
  present: number;
  late: number;
  excused: number;
  absent: number;
  attendancePercentage: number | null;
}

/**
 * Calculates attendance percentages strictly from eligible recorded sessions.
 * Cancelled or rescheduled sessions are excluded so they never count as absences.
 */
export function calculateAttendanceSummary(
  records: Pick<AttendanceDocument, "sessionId" | "status">[],
  sessionStatusById?: Map<string, ClassSessionStatus>
): AttendanceSummary {
  let present = 0;
  let late = 0;
  let excused = 0;
  let absent = 0;

  for (const rec of records) {
    const sessStatus = sessionStatusById?.get(rec.sessionId);
    if (sessStatus === "cancelled" || sessStatus === "rescheduled") {
      continue;
    }
    if (rec.status === "present") present += 1;
    else if (rec.status === "late") late += 1;
    else if (rec.status === "excused") excused += 1;
    else if (rec.status === "absent") absent += 1;
  }

  const totalEligibleRecorded = present + late + excused + absent;
  const attendedCount = present + late;
  const attendancePercentage =
    totalEligibleRecorded > 0
      ? Math.round((attendedCount / totalEligibleRecorded) * 100)
      : null;

  return {
    totalEligibleRecorded,
    present,
    late,
    excused,
    absent,
    attendancePercentage,
  };
}

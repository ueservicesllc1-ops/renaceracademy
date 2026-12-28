import { Timestamp } from "firebase-admin/firestore";

export function nowTimestamp(): Timestamp {
  return Timestamp.now();
}

export function toIsoString(value: unknown): string | null {
  if (!value) return null;
  if (typeof value === "string") return value;
  if (value instanceof Date) return value.toISOString();
  if (
    typeof value === "object" &&
    value !== null &&
    "toDate" in value &&
    typeof (value as { toDate: unknown }).toDate === "function"
  ) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return null;
}

export function serializeDocTimestamps<T extends Record<string, unknown>>(
  data: T
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(data)) {
    if (
      val &&
      typeof val === "object" &&
      "toDate" in val &&
      typeof (val as { toDate: unknown }).toDate === "function"
    ) {
      out[key] = (val as { toDate: () => Date }).toDate().toISOString();
    } else {
      out[key] = val;
    }
  }
  return out;
}

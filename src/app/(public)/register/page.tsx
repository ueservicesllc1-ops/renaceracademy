import { redirect } from "next/navigation";

/**
 * Public self-registration is closed by institutional policy.
 * Prospective students apply via Admissions (/admissions/apply); accounts are
 * automatically provisioned with temporary credentials after approval & initial payment.
 */
export default function RegisterRedirectPage() {
  redirect("/admissions/apply");
}

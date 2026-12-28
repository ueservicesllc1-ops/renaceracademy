import { NextResponse } from "next/server";

/**
 * Open public account self-registration is disabled.
 * Prospective students must submit an admission application at `/admissions/apply`.
 * Student accounts are provisioned automatically upon admission approval and initial payment confirmation.
 */
export async function POST() {
  return NextResponse.json(
    {
      error:
        "El registro público directo está cerrado. Por favor postula en /admissions/apply para iniciar tu proceso de admisión.",
      code: "PUBLIC_REGISTRATION_DISABLED",
      applyUrl: "/admissions/apply",
    },
    { status: 403 }
  );
}

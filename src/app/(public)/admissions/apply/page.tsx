import type { Metadata } from "next";
import { PublicApplicationFormClient } from "@/components/admissions/PublicApplicationFormClient";

export const metadata: Metadata = {
  title: "Apply for Admission | Renacer Music Academy",
  description:
    "Submit your official admission application to Renacer Music Academy for in-person or online music education.",
};

export default function PublicAdmissionsApplyPage() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-16 space-y-8">
      <div>
        <p className="text-eyebrow text-gold mb-2">Admissions / Admisiones</p>
        <h1 className="font-display text-4xl text-charcoal">
          Official Admission Application
        </h1>
        <p className="mt-2 text-sm text-neutral-gray">
          Complete the form below to apply for one of Renacer Music Academy&apos;s six official academic programs. Minor applicants require parent or guardian authorization.
        </p>
      </div>
      <PublicApplicationFormClient />
    </main>
  );
}

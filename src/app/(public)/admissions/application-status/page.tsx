import type { Metadata } from "next";
import { PublicApplicationStatusClient } from "@/components/admissions/PublicApplicationStatusClient";

export const metadata: Metadata = {
  title: "Application Status | Renacer Music Academy",
  description:
    "Check the current status of your Renacer Music Academy admissions application using your tracking code.",
};

export default function PublicApplicationStatusPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16 space-y-8">
      <div>
        <p className="text-eyebrow text-gold mb-2">Admissions / Admisiones</p>
        <h1 className="font-display text-4xl text-charcoal">
          Application Status Lookup
        </h1>
        <p className="mt-2 text-sm text-neutral-gray">
          Enter your official tracking code and email address to view your current application status.
        </p>
      </div>
      <PublicApplicationStatusClient />
    </main>
  );
}

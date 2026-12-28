import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { buildPageMetadata } from "@/config/seo";
import { Card } from "@/components/ui";

export const metadata = buildPageMetadata({
  title: "Unauthorized Access",
  description: "Access restricted to authorized RENACER MUSIC ACADEMY accounts.",
  path: "/unauthorized",
});

export default function UnauthorizedPage() {
  return (
    <section className="mx-auto max-w-lg px-4 py-20 sm:px-6 text-center">
      <Card padding="lg">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-[2px] border border-error/30 bg-error-bg text-error">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="font-display text-3xl font-medium text-charcoal">
          Unauthorized Access
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-neutral-gray">
          Your account does not have permission to access the requested portal
          or resource.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/login"
            className="inline-flex h-10 items-center justify-center rounded-[2px] bg-charcoal px-5 text-xs font-semibold uppercase tracking-[0.12em] text-white hover:bg-deep-black"
          >
            Sign In
          </Link>
          <Link
            href="/"
            className="inline-flex h-10 items-center justify-center rounded-[2px] border border-border-gray bg-ivory px-5 text-xs font-semibold uppercase tracking-[0.12em] text-charcoal hover:border-gold"
          >
            Return Home
          </Link>
        </div>
      </Card>
    </section>
  );
}

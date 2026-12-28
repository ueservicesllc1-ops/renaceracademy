"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { Button, Card } from "@/components/ui";
import { logoutAccount } from "@/lib/auth/client-auth";
import type { AccountStatus } from "@/lib/auth/roles";

export function AccountStatusGate({
  status,
  email,
}: {
  status: AccountStatus;
  email: string;
}) {
  const router = useRouter();
  const [signingOut, setSigningOut] = React.useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    await logoutAccount();
    router.push("/login");
    router.refresh();
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-ivory px-4 py-16">
      <Card padding="lg" className="w-full max-w-md text-center">
        <div className="mb-6 flex justify-center">
          <BrandLogo variant="secondary" size="sm" />
        </div>
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-[2px] border border-error/30 bg-error-bg text-error">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="font-display text-2xl font-medium text-charcoal">
          Account Access Restricted
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-neutral-gray">
          The account <strong className="text-charcoal">{email}</strong> is
          currently marked as{" "}
          <strong className="uppercase text-error">{status}</strong>. Please
          contact RENACER MUSIC ACADEMY administration for assistance.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Button
            variant="primary"
            size="md"
            isLoading={signingOut}
            onClick={handleSignOut}
          >
            Sign Out
          </Button>
        </div>
      </Card>
    </div>
  );
}

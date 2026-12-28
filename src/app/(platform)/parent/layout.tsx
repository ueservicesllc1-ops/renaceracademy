import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { AccountStatusGate } from "@/components/dashboard/AccountStatusGate";
import { evaluatePortalAccess } from "@/lib/auth/server-auth";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Parent Portal",
};

export default async function ParentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const access = await evaluatePortalAccess("parent");

  if (access.status === "unauthenticated") {
    redirect("/login?next=/parent");
  }
  if (access.status === "account_blocked") {
    return (
      <AccountStatusGate
        status={access.user.accountStatus}
        email={access.user.email}
      />
    );
  }
  if (access.status === "wrong_portal") {
    redirect(access.redirectTo);
  }

  return (
    <DashboardShell role="parent" currentUser={access.user}>
      {children}
    </DashboardShell>
  );
}

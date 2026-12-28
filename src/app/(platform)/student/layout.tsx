import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { AccountStatusGate } from "@/components/dashboard/AccountStatusGate";
import { evaluatePortalAccess } from "@/lib/auth/server-auth";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Student Portal",
};

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const access = await evaluatePortalAccess("student");

  if (access.status === "unauthenticated") {
    redirect("/login?next=/student");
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
  if (access.user.mustChangePassword) {
    redirect("/change-password");
  }

  return (
    <DashboardShell role="student" currentUser={access.user}>
      {children}
    </DashboardShell>
  );
}

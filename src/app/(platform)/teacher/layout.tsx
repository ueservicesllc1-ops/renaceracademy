import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { AccountStatusGate } from "@/components/dashboard/AccountStatusGate";
import { evaluatePortalAccess } from "@/lib/auth/server-auth";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Teacher Portal",
};

export default async function TeacherLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const access = await evaluatePortalAccess("teacher");

  if (access.status === "unauthenticated") {
    redirect("/login?next=/teacher");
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
    <DashboardShell role="teacher" currentUser={access.user}>
      {children}
    </DashboardShell>
  );
}

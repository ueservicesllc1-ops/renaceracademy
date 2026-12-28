import { DashboardSectionPlaceholder } from "@/components/dashboard/DashboardSectionPlaceholder";

export default async function StudentSectionPage({
  params,
}: {
  params: Promise<{ section: string[] }>;
}) {
  const { section } = await params;
  return (
    <DashboardSectionPlaceholder
      role="student"
      sectionSlug={section.join("/")}
    />
  );
}

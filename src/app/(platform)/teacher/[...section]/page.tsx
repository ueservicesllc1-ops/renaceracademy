import { DashboardSectionPlaceholder } from "@/components/dashboard/DashboardSectionPlaceholder";

export default async function TeacherSectionPage({
  params,
}: {
  params: Promise<{ section: string[] }>;
}) {
  const { section } = await params;
  return (
    <DashboardSectionPlaceholder
      role="teacher"
      sectionSlug={section.join("/")}
    />
  );
}

import { DashboardSectionPlaceholder } from "@/components/dashboard/DashboardSectionPlaceholder";

export default async function ParentSectionPage({
  params,
}: {
  params: Promise<{ section: string[] }>;
}) {
  const { section } = await params;
  return (
    <DashboardSectionPlaceholder
      role="parent"
      sectionSlug={section.join("/")}
    />
  );
}

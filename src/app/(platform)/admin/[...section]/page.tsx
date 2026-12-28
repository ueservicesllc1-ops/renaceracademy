import { DashboardSectionPlaceholder } from "@/components/dashboard/DashboardSectionPlaceholder";

export default async function AdminSectionPage({
  params,
}: {
  params: Promise<{ section: string[] }>;
}) {
  const { section } = await params;
  return (
    <DashboardSectionPlaceholder
      role="admin"
      sectionSlug={section.join("/")}
    />
  );
}

import { notFound } from "next/navigation";
import { ACADEMY_MEDIA, type ProgramMediaSlug } from "@/config/media";
import { BRAND } from "@/config/brand";
import { buildPageMetadata, SITE_URL } from "@/config/seo";
import { PROGRAM_SLUGS, getLocalizedProgram } from "@/i18n/programs-content";
import { ProgramDetailView } from "@/components/public/ProgramDetailView";
import { StructuredData } from "@/components/seo/StructuredData";

export function generateStaticParams() {
  return PROGRAM_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const program = getLocalizedProgram(slug, "es");
  if (!program) return { title: "Program Not Found" };

  return buildPageMetadata({
    title: program.seoTitle,
    description: program.seoDescription,
    path: `/programs/${program.slug}`,
    image: ACADEMY_MEDIA.programs[program.slug].src,
    keywords: [program.name, program.department, ...program.keyAreas],
  });
}

export default async function ProgramDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const programEn = getLocalizedProgram(slug, "en");

  if (!programEn) {
    notFound();
  }

  const courseSchema = {
    "@context": "https://schema.org",
    "@type": "Course",
    name: `${programEn.name} — ${BRAND.name}`,
    description: programEn.introduction,
    url: `${SITE_URL}/programs/${programEn.slug}`,
    provider: {
      "@type": "MusicSchool",
      name: BRAND.name,
      url: SITE_URL,
    },
    inLanguage: ["es", "en"],
    educationalLevel: [
      "Musical Initiation",
      "Beginner",
      "Intermediate",
      "Advanced",
      "Specialization",
    ],
  };

  return (
    <>
      <StructuredData data={courseSchema} />
      <ProgramDetailView slug={slug as ProgramMediaSlug} />
    </>
  );
}

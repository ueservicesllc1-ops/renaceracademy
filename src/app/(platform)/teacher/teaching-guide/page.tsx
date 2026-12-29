import { requireRoles } from "@/lib/auth/server-auth";
import { PageHeader } from "@/components/ui";
import { TeacherTeachingGuideClient } from "@/components/teacher/TeacherTeachingGuideClient";

export default async function TeacherTeachingGuidePage() {
  await requireRoles([
    "teacher",
    "super_admin",
    "general_director",
    "academic_director",
    "academic_coordinator",
  ]);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Manual Pedagógico Institucional"
        title="Guía del Maestro"
        description="Guion paso a paso por programa y nivel: qué explicar exactamente, estructura de clase de 90 minutos (30 min teoría + 60 min práctica), ejercicios prácticos con BPM, corrección de errores comunes, tareas semanales y criterios de pase de nivel."
        breadcrumbs={[
          { label: "Portal Docente", href: "/teacher" },
          { label: "Guía del Maestro" },
        ]}
      />

      <TeacherTeachingGuideClient />
    </div>
  );
}

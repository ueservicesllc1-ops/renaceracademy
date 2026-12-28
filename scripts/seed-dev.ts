/**
 * Controlled Development-Only Firestore Seed Script
 * -------------------------------------------------
 * Seeds:
 *  - 6 official departments (piano, guitar, bass, drums, singing, music_production)
 *  - 5 official academic levels (initiation, beginner, intermediate, advanced, specialization)
 *  - 6 initial academic programs
 *  - institutionConfig/default
 *
 * SAFETY:
 *  - Refuses to execute when NODE_ENV === "production".
 *  - Requires FIRESTORE_EMULATOR_HOST unless ALLOW_NON_EMULATOR_SEED=true is explicitly set.
 *  - Non-destructive (uses merge writes; never deletes collections or creates admin users).
 */

import { getAdminDb } from "../src/lib/firebase/admin";
import { COLLECTIONS } from "../src/lib/firebase/collections";
import { nowTimestamp } from "../src/lib/firebase/timestamps";
import { writeAuditLog } from "../src/lib/db/repositories/audit-logs.repository";

async function runSeed() {
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "ABORTED: Development seed script cannot run in production."
    );
  }

  if (
    !process.env.FIRESTORE_EMULATOR_HOST &&
    process.env.ALLOW_NON_EMULATOR_SEED !== "true"
  ) {
    throw new Error(
      "ABORTED: FIRESTORE_EMULATOR_HOST is not set. Start Firebase Emulators or explicitly set ALLOW_NON_EMULATOR_SEED=true for a non-production dev project."
    );
  }

  const db = getAdminDb();
  const now = nowTimestamp();

  const departments = [
    {
      id: "piano",
      slug: "piano",
      name: { es: "Piano y Teclado", en: "Piano and Keyboard" },
      description: {
        es: "Departamento de estudios de piano acústico y teclado contemporáneo.",
        en: "Department of acoustic piano and contemporary keyboard studies.",
      },
    },
    {
      id: "guitar",
      slug: "guitar",
      name: { es: "Guitarra Acústica y Eléctrica", en: "Acoustic and Electric Guitar" },
      description: {
        es: "Departamento de guitarra acústica, eléctrica y ejecución práctica.",
        en: "Department of acoustic and electric guitar technique and performance.",
      },
    },
    {
      id: "bass",
      slug: "bass",
      name: { es: "Bajo Eléctrico", en: "Electric Bass" },
      description: {
        es: "Departamento de sección rítmica y bajo eléctrico.",
        en: "Department of rhythm section and electric bass.",
      },
    },
    {
      id: "drums",
      slug: "drums",
      name: { es: "Batería y Percusión", en: "Drums and Percussion" },
      description: {
        es: "Departamento de batería acústica, coordinación y percusión.",
        en: "Department of drums, rhythmic coordination, and percussion.",
      },
    },
    {
      id: "singing",
      slug: "singing",
      name: { es: "Canto y Formación Vocal", en: "Singing and Vocal Training" },
      description: {
        es: "Departamento de técnica vocal, respiración e interpretación.",
        en: "Department of vocal technique, breath control, and interpretation.",
      },
    },
    {
      id: "music_production",
      slug: "music-production",
      name: { es: "Producción Musical", en: "Music Production" },
      description: {
        es: "Departamento de grabación, DAW, MIDI, mezcla y masterización.",
        en: "Department of recording, DAW workflow, MIDI, mixing, and mastering.",
      },
    },
  ];

  const academicLevels = [
    {
      id: "initiation",
      order: 1,
      name: { es: "Iniciación Musical", en: "Musical Initiation" },
      description: {
        es: "Fundamentos rítmicos, auditivos y primer acercamiento musical.",
        en: "Foundational rhythm, ear awareness, and early musical orientation.",
      },
    },
    {
      id: "beginner",
      order: 2,
      name: { es: "Principiante", en: "Beginner" },
      description: {
        es: "Técnica inicial, lectura básica y repertorio introductorio.",
        en: "Introductory mechanics, basic reading, and foundational repertoire.",
      },
    },
    {
      id: "intermediate",
      order: 3,
      name: { es: "Intermedio", en: "Intermediate" },
      description: {
        es: "Consolidación técnica, armonía aplicada y ensamble.",
        en: "Technical consolidation, applied harmony, and ensemble skills.",
      },
    },
    {
      id: "advanced",
      order: 4,
      name: { es: "Avanzado", en: "Advanced" },
      description: {
        es: "Dominio interpretativo, lectura fluida y versatilidad estilística.",
        en: "Interpretive command, fluent reading, and stylistic versatility.",
      },
    },
    {
      id: "specialization",
      order: 5,
      name: { es: "Especialización", en: "Specialization" },
      description: {
        es: "Profundización artística y proyecto final de alto nivel.",
        en: "High-level artistic depth and capstone specialty mastery.",
      },
    },
  ];

  const allLevelIds = academicLevels.map((l) => l.id);

  const batch = db.batch();

  for (const dept of departments) {
    batch.set(
      db.collection(COLLECTIONS.departments).doc(dept.id),
      {
        ...dept,
        status: "active",
        createdAt: now,
        updatedAt: now,
      },
      { merge: true }
    );

    batch.set(
      db.collection(COLLECTIONS.programs).doc(dept.slug),
      {
        name: dept.name,
        slug: dept.slug,
        departmentId: dept.id,
        description: dept.description,
        modalityOptions: ["in_person", "online", "hybrid"],
        ageGroups:
          dept.id === "music_production"
            ? ["teenagers", "adults"]
            : ["children", "teenagers", "adults"],
        academicLevelIds: allLevelIds,
        curriculumId: null,
        status: "active",
        createdAt: now,
        updatedAt: now,
      },
      { merge: true }
    );
  }

  for (const level of academicLevels) {
    batch.set(
      db.collection(COLLECTIONS.academicLevels).doc(level.id),
      {
        ...level,
        createdAt: now,
        updatedAt: now,
      },
      { merge: true }
    );
  }

  batch.set(
    db.collection(COLLECTIONS.institutionConfig).doc("default"),
    {
      institutionName: "RENACER MUSIC ACADEMY",
      location: "New Jersey, United States",
      languages: ["es", "en"],
      defaultLanguage: "es",
      hybridModel: true,
      initialOfferingsOnly: true,
      updatedAt: now,
    },
    { merge: true }
  );

  await batch.commit();

  await writeAuditLog({
    action: "system.seeded",
    actorUid: "system-seed-script",
    actorRole: "system",
    targetCollection: COLLECTIONS.institutionConfig,
    targetId: "default",
    summary:
      "Seeded 6 departments, 5 academic levels, 6 initial programs, and institutional config",
    metadata: {
      departments: departments.length,
      academicLevels: academicLevels.length,
      programs: departments.length,
    },
  });

  console.log("Development seed completed successfully.");
}

runSeed().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});

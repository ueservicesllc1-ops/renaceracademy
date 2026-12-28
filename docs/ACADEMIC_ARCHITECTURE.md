# Academic Architecture — RENACER MUSIC ACADEMY

## 1. Hierarchical Academic Model
```
Program (6 official programs)
  → Academic Level (5 official levels: initiation → specialization)
    → Curriculum (versioned via immutable curriculumVersions snapshots)
      → Subject (specialty & transversal music theory subjects)
        → Unit (ordered)
          → Topic (ordered)
            → Lesson (reusable structured lesson plans)
              → Academic Resources (Backblaze B2 private objects / verified HTTPS links)
```

## 2. Firestore Collections Used & Added
- Reused existing collections: `departments`, `programs`, `academicLevels`, `academicPeriods`, `curriculum`, `curriculumVersions`, `subjects`, `lessons`, `auditLogs`.
- Added collections: `units`, `topics`, `competencies`, `academicResources`.

## 3. Core Institutional Rules
- Exactly six initial official programs (`piano`, `guitar`, `bass`, `drums`, `singing`, `music-production`).
- Music Theory is transversal and integrated into each program; never an independent program.
- Inactive programs or levels cannot be assigned to new curricula, while existing academic history remains preserved.

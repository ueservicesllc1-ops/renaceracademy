"use client";

import React, { useState } from "react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  CREDENTIAL_CATEGORY_LABELS,
  type OfficialAcademicTranscript,
} from "@/lib/db/certificates-models";

export function AcademicTranscriptView({
  transcript,
}: {
  transcript: OfficialAcademicTranscript;
}) {
  const [lang, setLang] = useState<"es" | "en">(
    transcript.student.preferredLanguage || "en"
  );
  const isEs = lang === "es";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <div className="flex gap-2">
          <Button
            size="sm"
            variant={lang === "en" ? "primary" : "secondary"}
            onClick={() => setLang("en")}
          >
            English
          </Button>
          <Button
            size="sm"
            variant={lang === "es" ? "primary" : "secondary"}
            onClick={() => setLang("es")}
          >
            Español
          </Button>
        </div>
        <Button size="sm" variant="gold" onClick={() => window.print()}>
          {isEs ? "Imprimir / Guardar PDF" : "Print / Save PDF"}
        </Button>
      </div>

      <Card className="p-6 md:p-8 space-y-6 border-[#C5A46D]/50">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E7E5E0] pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#C5A46D]">
              {transcript.institutionName}
            </p>
            <h2 className="mt-1 font-serif text-2xl text-[#171717]">
              {isEs
                ? "Expediente Académico Oficial"
                : "Official Academic Transcript"}
            </h2>
            <p className="text-xs text-[#777777]">{transcript.institutionLocation}</p>
          </div>
          <div className="text-right text-xs text-[#555555]">
            <p>
              <strong>{isEs ? "Generado:" : "Generated:"}</strong>{" "}
              {transcript.generatedAtUtc.slice(0, 19)} UTC
            </p>
            <p>
              <strong>{isEs ? "Código de Estudiante:" : "Student ID:"}</strong>{" "}
              {transcript.student.studentCode}
            </p>
            <p>
              <strong>{isEs ? "Estado:" : "Status:"}</strong>{" "}
              {transcript.student.lifecycleStatus}
            </p>
          </div>
        </div>

        {/* Student Identification */}
        <div>
          <p className="text-xs uppercase tracking-wider text-[#777777]">
            {isEs ? "Estudiante" : "Student Legal Name"}
          </p>
          <p className="font-serif text-xl text-[#171717]">
            {transcript.student.fullName}
          </p>
        </div>

        {/* Enrollments */}
        <div className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#171717]">
            {isEs ? "Programas, Niveles y Períodos Académicos" : "Academic Programs, Levels & Periods"}
          </h3>
          {transcript.enrollments.length === 0 ? (
            <p className="text-xs text-[#777777]">
              {isEs ? "Sin matrículas registradas." : "No recorded enrollments."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E7E5E0] text-[#777777] uppercase">
                  <tr>
                    <th className="py-2 pr-3">{isEs ? "Programa" : "Program"}</th>
                    <th className="py-2 pr-3">{isEs ? "Nivel" : "Level"}</th>
                    <th className="py-2 pr-3">{isEs ? "Período" : "Period"}</th>
                    <th className="py-2 pr-3">{isEs ? "Modalidad" : "Modality"}</th>
                    <th className="py-2">{isEs ? "Estado" : "Status"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E5E0]">
                  {transcript.enrollments.map((e) => (
                    <tr key={e.enrollmentId}>
                      <td className="py-2 pr-3 font-medium">
                        {isEs ? e.programName.es : e.programName.en}
                      </td>
                      <td className="py-2 pr-3">
                        {isEs ? e.academicLevelName.es : e.academicLevelName.en}
                      </td>
                      <td className="py-2 pr-3">{e.academicPeriodId}</td>
                      <td className="py-2 pr-3">{e.modality}</td>
                      <td className="py-2">{e.enrollmentStatus}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Gradebook Summaries (Missing vs Zero Explicitly Distinguished) */}
        <div className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#171717]">
            {isEs ? "Calificaciones Finales Publicadas" : "Published Final Gradebook Summaries"}
          </h3>
          {transcript.gradebookSummaries.length === 0 ? (
            <p className="text-xs text-[#777777]">
              {isEs
                ? "Aún no existen calificaciones finales publicadas."
                : "No published final gradebook records yet."}
            </p>
          ) : (
            <div className="divide-y divide-[#E7E5E0] text-xs">
              {transcript.gradebookSummaries.map((g) => (
                <div
                  key={g.classGroupId}
                  className="flex flex-wrap items-center justify-between gap-2 py-2"
                >
                  <span>
                    <strong>{g.programId}</strong> ({g.academicLevelId}) &bull; Class{" "}
                    {g.classGroupId} ({g.completedAssessmentCount}/{g.totalAssessmentCount}{" "}
                    {isEs ? "evaluaciones" : "assessments"})
                  </span>
                  {g.isComplete && g.weightedPercentage !== null ? (
                    <Badge variant={g.passed ? "success" : "warning"}>
                      {g.weightedPercentage}% — {g.performanceLabel}
                    </Badge>
                  ) : (
                    <Badge variant="default">
                      {isEs
                        ? "En progreso / Sin calificación final"
                        : "In Progress / Not Yet Evaluated"}
                    </Badge>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Competencies & Attendance */}
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#171717]">
              {isEs ? "Competencias Evaluadas" : "Competencies Achieved"}
            </h3>
            {transcript.competenciesAchieved.length === 0 ? (
              <p className="text-xs text-[#777777]">
                {isEs ? "Sin evaluaciones de competencias." : "No competency records yet."}
              </p>
            ) : (
              <div className="space-y-1 text-xs">
                {transcript.competenciesAchieved.slice(0, 12).map((c, idx) => (
                  <div key={`${c.competencyId}-${idx}`} className="flex justify-between">
                    <span>{c.competencyId}</span>
                    <Badge variant="default">{c.state}</Badge>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#171717]">
              {isEs ? "Resumen de Asistencia" : "Attendance Summary"}
            </h3>
            <p className="text-xs text-[#171717]">
              {isEs ? "Tasa de asistencia:" : "Attendance rate:"}{" "}
              <strong>
                {transcript.attendanceSummary.attendanceRatePercentage !== null
                  ? `${transcript.attendanceSummary.attendanceRatePercentage}%`
                  : isEs
                    ? "Sin sesiones registradas"
                    : "No recorded sessions"}
              </strong>
            </p>
            <p className="text-xs text-[#777777]">
              Present: {transcript.attendanceSummary.presentCount} &bull; Late:{" "}
              {transcript.attendanceSummary.lateCount} &bull; Excused:{" "}
              {transcript.attendanceSummary.excusedCount} &bull; Absent:{" "}
              {transcript.attendanceSummary.absentCount}
            </p>
          </div>
        </div>

        {/* Issued Credentials */}
        <div className="space-y-2 border-t border-[#E7E5E0] pt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#171717]">
            {isEs ? "Certificados y Diplomas Emitidos" : "Official Certificates & Diplomas Issued"}
          </h3>
          {transcript.issuedCredentials.length === 0 ? (
            <p className="text-xs text-[#777777]">
              {isEs ? "Sin credenciales emitidas." : "No official credentials issued yet."}
            </p>
          ) : (
            <div className="divide-y divide-[#E7E5E0] text-xs">
              {transcript.issuedCredentials.map((c) => (
                <div key={c.certificateNumber} className="flex flex-wrap justify-between gap-2 py-2">
                  <span>
                    <strong>
                      {isEs
                        ? CREDENTIAL_CATEGORY_LABELS[c.credentialCategory].es
                        : CREDENTIAL_CATEGORY_LABELS[c.credentialCategory].en}
                    </strong>{" "}
                    ({c.certificateNumber})
                  </span>
                  <span className="font-mono text-[#777777]">
                    {c.verificationCode} &bull; {c.issuedDate}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}

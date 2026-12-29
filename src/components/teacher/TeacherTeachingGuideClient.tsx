"use client";

import * as React from "react";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  Check,
  Music,
  Printer,
  Search,
  Wrench,
} from "lucide-react";
import { MASTER_TEACHING_GUIDES } from "@/lib/teaching-guide";
import { Badge, Card } from "@/components/ui";

export function TeacherTeachingGuideClient() {
  const [selectedProgramId, setSelectedProgramId] = React.useState(
    MASTER_TEACHING_GUIDES[0].id
  );
  const [selectedLevelCode, setSelectedLevelCode] = React.useState(
    MASTER_TEACHING_GUIDES[0].levels[0].levelCode
  );
  const [searchQuery, setSearchQuery] = React.useState("");
  const [copiedCode, setCopiedCode] = React.useState<string | null>(null);

  const activeProgram =
    MASTER_TEACHING_GUIDES.find((p) => p.id === selectedProgramId) ??
    MASTER_TEACHING_GUIDES[0];

  React.useEffect(() => {
    setSelectedLevelCode(activeProgram.levels[0]?.levelCode ?? "01");
  }, [activeProgram.id, activeProgram.levels]);

  const activeLevel =
    activeProgram.levels.find((l) => l.levelCode === selectedLevelCode) ??
    activeProgram.levels[0];

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const matchingUnits = React.useMemo(() => {
    if (!normalizedQuery) return null;
    const hits: Array<{
      programTitle: string;
      programId: string;
      levelCode: string;
      levelName: string;
      unit: (typeof activeLevel.units)[number];
    }> = [];
    for (const prog of MASTER_TEACHING_GUIDES) {
      for (const lvl of prog.levels) {
        for (const u of lvl.units) {
          const blob = [
            prog.title,
            lvl.levelName,
            u.title,
            u.code,
            ...u.exactExplanation,
            ...u.practicalExercises,
            u.weeklyHomework,
          ]
            .join(" ")
            .toLowerCase();
          if (blob.includes(normalizedQuery)) {
            hits.push({
              programTitle: prog.title,
              programId: prog.id,
              levelCode: lvl.levelCode,
              levelName: lvl.levelName,
              unit: u,
            });
          }
        }
      }
    }
    return hits;
  }, [normalizedQuery, activeLevel]);

  const handleCopyHomework = async (code: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      // Clipboard API fallback ignored silently
    }
  };

  return (
    <div className="space-y-8">
      {/* Top Toolbar: Search + Print */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-gray" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar tema (ej. X32, feedback, cejilla, lip trill, 6/8, inversiones)..."
            className="h-10 w-full rounded-[2px] border border-border-gray bg-white pl-9 pr-3 text-sm text-charcoal focus:border-[#E50914] focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-[2px] border border-charcoal bg-charcoal px-4 text-xs font-semibold uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#E50914] hover:border-[#E50914] cursor-pointer"
        >
          <Printer className="h-4 w-4" />
          <span>Imprimir Guía de Clase</span>
        </button>
      </div>

      {/* Global Search Results Mode */}
      {matchingUnits ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-charcoal">
              {matchingUnits.length} resultado(s) para &ldquo;{searchQuery}&rdquo;
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="text-xs font-semibold uppercase tracking-wider text-[#E50914] hover:underline cursor-pointer"
            >
              Limpiar búsqueda
            </button>
          </div>
          {matchingUnits.length === 0 ? (
            <Card padding="lg">
              <p className="text-sm text-neutral-gray">
                No se encontraron unidades con ese término. Prueba con palabras como
                &ldquo;consola&rdquo;, &ldquo;feedback&rdquo;, &ldquo;cejilla&rdquo;,
                &ldquo;pedal&rdquo;, &ldquo;in-ear&rdquo; o &ldquo;rudimentos&rdquo;.
              </p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {matchingUnits.map((hit) => (
                <Card key={`${hit.programId}-${hit.unit.code}`} padding="md">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-[#E50914]">
                        {hit.programTitle} · Nivel {hit.levelCode} ({hit.levelName})
                      </p>
                      <h3 className="mt-1 font-sans text-lg font-bold text-charcoal">
                        {hit.unit.code} — {hit.unit.title}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedProgramId(hit.programId);
                        setTimeout(() => setSelectedLevelCode(hit.levelCode), 0);
                        setSearchQuery("");
                      }}
                      className="rounded-[2px] bg-[#0A0A0A] px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#E50914] cursor-pointer"
                    >
                      Abrir Unidad
                    </button>
                  </div>
                  <p className="mt-2 text-sm text-neutral-gray line-clamp-2">
                    {hit.unit.exactExplanation[0]}
                  </p>
                </Card>
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Program Track Tabs */}
          <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0 print:hidden">
            {MASTER_TEACHING_GUIDES.map((prog) => {
              const isSelected = prog.id === activeProgram.id;
              return (
                <button
                  key={prog.id}
                  type="button"
                  onClick={() => setSelectedProgramId(prog.id)}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-[2px] border px-3.5 py-2 text-xs font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer ${
                    isSelected
                      ? "border-[#E50914] bg-[#0A0A0A] text-white"
                      : "border-border-gray bg-white text-charcoal hover:border-charcoal"
                  }`}
                >
                  <Music
                    className={`h-3.5 w-3.5 ${
                      isSelected ? "text-[#E50914]" : "text-neutral-gray"
                    }`}
                  />
                  <span>{prog.title}</span>
                </button>
              );
            })}
          </div>

          {/* Program Overview + Equipment */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <Card padding="lg" className="lg:col-span-8 border-t-4 border-t-[#E50914]">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="dark">{activeProgram.monthlyPrice}</Badge>
                <Badge variant="default">{activeProgram.audience}</Badge>
              </div>
              <h2 className="mt-3 font-sans text-2xl font-extrabold tracking-tight text-charcoal">
                {activeProgram.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-neutral-gray">
                {activeProgram.overview}
              </p>
            </Card>

            <Card variant="ivory" padding="lg" className="lg:col-span-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.15em] text-[#E50914]">
                <Wrench className="h-4 w-4" />
                <span>Equipo Requerido en Clase</span>
              </div>
              <ul className="mt-3 space-y-2 text-xs leading-relaxed text-charcoal/90">
                {activeProgram.requiredEquipment.map((eq) => (
                  <li key={eq} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-charcoal" />
                    <span>{eq}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          {/* 90-Minute Class Blueprint (30 min Theory + 60 min Practice) */}
          <Card padding="lg" className="bg-[#0A0A0A] text-white border-[#0A0A0A]">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-[#E50914]">
              <Clock className="h-4 w-4" />
              <span>Estructura Exacta de Clase (90 Minutos: 30 min Teoría + 60 min Práctica)</span>
            </div>
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {activeProgram.classBlueprint90Min.map((slot) => (
                <div
                  key={slot.minutes}
                  className="border border-white/15 bg-white/5 p-3.5"
                >
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#E50914]">
                    {slot.minutes}
                  </p>
                  <p className="mt-1 text-xs font-bold text-white">{slot.phase}</p>
                  <p className="mt-1.5 text-xs leading-relaxed text-white/75">
                    {slot.instruction}
                  </p>
                </div>
              ))}
            </div>
          </Card>

          {/* Level Selector */}
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2 border-b border-border-gray pb-4 sm:flex sm:flex-wrap print:hidden">
              {activeProgram.levels.map((lvl) => {
                const isSelected = lvl.levelCode === activeLevel.levelCode;
                return (
                  <button
                    key={lvl.levelCode}
                    type="button"
                    onClick={() => setSelectedLevelCode(lvl.levelCode)}
                    className={`rounded-[2px] border px-4 py-2 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? "border-[#E50914] bg-[#E50914] text-white"
                        : "border-border-gray bg-white text-charcoal hover:border-charcoal"
                    }`}
                  >
                    <span className="block text-[10px] font-bold uppercase tracking-widest opacity-80">
                      Nivel {lvl.levelCode}
                    </span>
                    <span className="block text-xs font-bold">{lvl.levelName}</span>
                  </button>
                );
              })}
            </div>

            {/* Active Level Header */}
            <Card variant="ivory" padding="md">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#E50914]">
                    Nivel {activeLevel.levelCode} · Duración estimada: {activeLevel.durationEstimate}
                  </p>
                  <h3 className="mt-1 font-sans text-xl font-extrabold text-charcoal">
                    {activeLevel.levelName}
                  </h3>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-1 gap-4 border-t border-border-gray pt-4 md:grid-cols-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-gray">
                    Objetivo Central del Nivel
                  </p>
                  <p className="mt-1 text-sm text-charcoal">{activeLevel.coreObjective}</p>
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-gray">
                    Teoría Musical Integrada en Este Nivel
                  </p>
                  <p className="mt-1 text-sm text-charcoal">
                    {activeLevel.integratedTheoryFocus}
                  </p>
                </div>
              </div>
            </Card>

            {/* Detailed Step-by-Step Teaching Units */}
            <div className="space-y-6">
              {activeLevel.units.map((unit) => (
                <Card key={unit.code} padding="lg" className="space-y-6">
                  <div className="border-b border-border-gray pb-4">
                    <span className="inline-block bg-[#0A0A0A] px-2.5 py-1 text-[11px] font-bold uppercase tracking-widest text-white">
                      {unit.code}
                    </span>
                    <h4 className="mt-2 font-sans text-xl font-extrabold text-charcoal">
                      {unit.title}
                    </h4>
                  </div>

                  {/* 1. Qué Explicar Exactamente */}
                  <div>
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[#E50914]">
                      <BookOpen className="h-4 w-4" />
                      <span>1. Guion Pedagógico — Qué Explicar Paso a Paso</span>
                    </div>
                    <ol className="mt-3 space-y-3">
                      {unit.exactExplanation.map((step, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-3 text-sm leading-relaxed text-charcoal/90"
                        >
                          <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-charcoal text-[11px] font-bold text-white">
                            {idx + 1}
                          </span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>
                  </div>

                  {/* 2. Ejercicios Prácticos Concretos */}
                  <div className="rounded-[2px] border border-border-gray bg-ivory/60 p-5">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-charcoal">
                      <CheckCircle2 className="h-4 w-4 text-[#E50914]" />
                      <span>2. Ejercicios Prácticos Concretos en Clase</span>
                    </div>
                    <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-charcoal/90">
                      {unit.practicalExercises.map((ex, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span className="font-bold text-[#E50914]">→</span>
                          <span>{ex}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* 3. Errores Comunes y Cómo Corregirlos */}
                  <div>
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-amber-700">
                      <AlertTriangle className="h-4 w-4" />
                      <span>3. Errores Comunes del Estudiante y Corrección Inmediata</span>
                    </div>
                    <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                      {unit.commonMistakes.map((item, idx) => (
                        <div
                          key={idx}
                          className="rounded-[2px] border border-amber-200 bg-amber-50/60 p-4 text-sm"
                        >
                          <p className="font-semibold text-charcoal">
                            Error: {item.mistake}
                          </p>
                          <p className="mt-1.5 text-charcoal/85">
                            <span className="font-bold text-emerald-800">Corrección: </span>
                            {item.correction}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 4. Tarea Semanal + 5. Criterio de Pase */}
                  <div className="grid grid-cols-1 gap-4 border-t border-border-gray pt-5 md:grid-cols-2">
                    <div className="rounded-[2px] border border-border-gray bg-white p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-[0.12em] text-charcoal">
                          4. Tarea Semanal Sugerida
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyHomework(unit.code, unit.weeklyHomework)}
                          className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#E50914] hover:underline cursor-pointer print:hidden"
                        >
                          {copiedCode === unit.code ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              <span>Copiada</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>Copiar Tarea</span>
                            </>
                          )}
                        </button>
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-neutral-gray">
                        {unit.weeklyHomework}
                      </p>
                    </div>

                    <div className="rounded-[2px] border border-emerald-200 bg-emerald-50/50 p-4">
                      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-emerald-900">
                        <ClipboardCheck className="h-4 w-4" />
                        <span>5. Criterio de Dominio / Pase de Nivel</span>
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-emerald-950/90">
                        {unit.passCriteria}
                      </p>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

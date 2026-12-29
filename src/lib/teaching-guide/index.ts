import { INSTRUMENT_TEACHING_GUIDES } from "./tracks-instruments";
import { VOCAL_PRODUCTION_KIDS_GUIDES } from "./tracks-vocal-production-kids";
import type { ProgramTeachingGuide } from "./types";

export * from "./types";

export const MASTER_TEACHING_GUIDES: ProgramTeachingGuide[] = [
  ...INSTRUMENT_TEACHING_GUIDES,
  ...VOCAL_PRODUCTION_KIDS_GUIDES,
];

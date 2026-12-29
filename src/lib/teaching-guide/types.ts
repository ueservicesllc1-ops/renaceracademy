export interface ClassBlueprintSlot {
  minutes: string;
  phase: string;
  instruction: string;
}

export interface CommonMistakeFix {
  mistake: string;
  correction: string;
}

export interface TeachingUnit {
  code: string;
  title: string;
  exactExplanation: string[];
  practicalExercises: string[];
  commonMistakes: CommonMistakeFix[];
  weeklyHomework: string;
  passCriteria: string;
}

export interface LevelTeachingGuide {
  levelCode: string;
  levelName: string;
  durationEstimate: string;
  coreObjective: string;
  integratedTheoryFocus: string;
  units: TeachingUnit[];
}

export interface ProgramTeachingGuide {
  id: string;
  title: string;
  monthlyPrice: string;
  audience: string;
  overview: string;
  requiredEquipment: string[];
  classBlueprint90Min: ClassBlueprintSlot[];
  levels: LevelTeachingGuide[];
}

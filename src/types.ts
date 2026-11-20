export type Pricing = 'free' | 'partial' | 'paid';

export interface Course {
  id: string;
  name: string;
  provider: string;
  pricing: Pricing;
  topic: string;
  description: string;
  url: string;
  verified: boolean;
  verifyNote?: string;
}

export type EvidenceKind = 'sql-tasks' | 'quiz' | 'python' | 'manual';
export interface EvidencePartDef {
  kind: EvidenceKind;
  ref: string[];
}
export type EvidenceDef = EvidencePartDef | { kind: 'all'; parts: EvidencePartDef[] };

export interface Module {
  id: number;
  slug: string;
  title: string;
  hours: string;
  goal: string;
  topics: string[];
  notes: string;
  practice: string[];
  doneCriteria: string;
  claudePrompt: string;
  prerequisites: number[];
  evidence: EvidenceDef;
  draft?: boolean;
  sources?: string[];
}

export interface SqlTask {
  id: string;
  title: string;
  description: string;
  expectedColumns: string[];
  solution: string;
  difficulty: 'temel' | 'ileri';
  moduleId: number;
}

export interface QuizQuestion {
  id: string;
  category: string;
  question: string;
  options: string[];
  answerIndex: number;
  explanation: string;
  moduleId: number;
}

export interface Flashcard {
  id: string;
  term: string;
  definition: string;
  moduleId: number;
}

export interface MockQuestion {
  id: string;
  role: string;
  question: string;
  answerSkeleton: string;
  moduleId: number;
}

export interface PythonCheckVar {
  name: string;
  columns?: string[];
  dtypes?: Record<string, string>;
  tolerance?: number;
  abs?: boolean;
}

export interface PythonExercise {
  id: string;
  title: string;
  description: string;
  solution: string;
  expectedOutputNote: string;
  moduleId: number;
  check?: { setup: string[]; reference?: string; vars: PythonCheckVar[] };
}

export interface Diagnostic {
  moduleId: number;
  title: string;
  questions: { id: string; prompt: string; code?: string; modelAnswer: string }[];
}

export interface Skill {
  key: string;
  name: string;
  levels: string[];
  moduleId?: number;
}

export interface Assessment {
  skills: Skill[];
  moduleStartWeek: Record<string, number>;
  rules: { moduleId: number; requires: { skill: string; min: number }[] }[];
  evidenceHint?: string;
}

export interface Week {
  n: number;
  title: string;
  items: string[];
  moduleIds: number[];
}

export interface Program {
  weeks: Week[];
  routines: string[];
}

export interface Source {
  category: string;
  title: string;
  url: string;
  note?: string;
}

export interface Site {
  title: string;
  subtitle: string;
  footer: string;
  intros: Record<string, string>;
  sqlSchema: string;
}

export interface PromptDef {
  title: string;
  text: string;
}

export interface Prompts {
  protocol: string[];
  weekly: PromptDef;
  progressReview: PromptDef;
  spokenReview: PromptDef;
}

export interface PageFrontmatter {
  title: string;
  kpis?: { value: string; label: string }[];
  skillMatrix?: { title: string; variant?: 'da' | 'de'; note?: string; items: { label: string; value: number }[] }[];
}

export interface TrackMeta {
  id: string;
  title: string;
  description: string;
  status: 'active' | 'draft';
  order: number;
  unlock?: { track: string; evidencedModules: number[] };
  authoringPrompt?: string;
}

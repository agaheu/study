// Loads everything under content/ at build time. New files that match these globs appear without code changes.
import { load as yamlLoad } from 'js-yaml';
import type {
  Assessment,
  Course,
  Diagnostic,
  Flashcard,
  MockQuestion,
  Module,
  PageFrontmatter,
  Program,
  Prompts,
  PythonExercise,
  QuizQuestion,
  Site,
  Source,
  SqlTask,
  TrackMeta,
} from '../types';

const json = import.meta.glob<unknown>(['/content/**/*.json', '!/content/schema/**'], {
  eager: true,
  import: 'default',
});
const pages = import.meta.glob<string>('/content/pages/*.md', { eager: true, query: '?raw', import: 'default' });

function file<T>(path: string): T {
  const v = json[`/content/${path}`];
  if (v === undefined) throw new Error(`content/${path} bulunamadı`);
  return v as T;
}
const optional = <T>(path: string): T | null => (json[`/content/${path}`] as T | undefined) ?? null;

// Base file + extra files in a same-named folder, e.g. quiz.json + quiz/*.json
function collection<T>(base: string, name: string): T[] {
  const extras = Object.keys(json)
    .filter((k) => k.startsWith(`/content/${base}${name}/`))
    .sort()
    .flatMap((k) => json[k] as T[]);
  return [...(optional<T[]>(`${base}${name}.json`) ?? []), ...extras];
}

export interface TrackContent {
  meta: TrackMeta;
  modules: Module[];
  sqlTasks: SqlTask[];
  quiz: QuizQuestion[];
  flashcards: Flashcard[];
  mockQuestions: MockQuestion[];
  pythonExercises: PythonExercise[];
  diagnostics: Diagnostic[];
  assessment: Assessment | null;
  program: Program | null;
}

function loadTrack(id: string): TrackContent {
  const base = `tracks/${id}/`;
  const index = optional<{ modules: { file: string }[] }>(`${base}modules/index.json`) ?? { modules: [] };
  return {
    meta: file<TrackMeta>(`${base}track.json`),
    modules: index.modules.map((e) => file<Module>(`${base}modules/${e.file}`)),
    sqlTasks: collection<SqlTask>(base, 'sql-tasks'),
    quiz: collection<QuizQuestion>(base, 'quiz'),
    flashcards: collection<Flashcard>(base, 'flashcards'),
    mockQuestions: collection<MockQuestion>(base, 'mock-interview'),
    pythonExercises: collection<PythonExercise>(base, 'python-exercises'),
    diagnostics: Object.keys(json)
      .filter((k) => k.startsWith(`/content/${base}diagnostics/`))
      .map((k) => json[k] as Diagnostic)
      .sort((a, b) => a.moduleId - b.moduleId),
    assessment: optional<Assessment>(`${base}assessment.json`),
    program: optional<Program>(`${base}program.json`),
  };
}

export const tracks: TrackContent[] = Object.keys(json)
  .map((k) => /^\/content\/tracks\/([^/]+)\/track\.json$/.exec(k)?.[1])
  .filter((id): id is string => !!id)
  .map(loadTrack)
  .sort((a, b) => a.meta.order - b.meta.order);

export const DEFAULT_TRACK = (tracks.find((t) => t.meta.status === 'active') ?? tracks[0]).meta.id;

export function getTrack(id: string): TrackContent {
  return tracks.find((t) => t.meta.id === id) ?? getTrack(DEFAULT_TRACK);
}

export const courses = collection<Course>('', 'courses');
export const sources = collection<Source>('', 'sources');
export const site = file<Site>('site.json');
export const prompts = file<Prompts>('prompts.json');

export interface Page {
  meta: PageFrontmatter;
  body: string;
}

export function page(name: string): Page {
  const raw = pages[`/content/pages/${name}.md`];
  if (raw === undefined) throw new Error(`content/pages/${name}.md bulunamadı`);
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(raw);
  if (!m) return { meta: { title: name }, body: raw };
  return { meta: yamlLoad(m[1]) as PageFrontmatter, body: m[2] };
}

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

// Base file + extra files in a same-named folder, e.g. quiz.json + quiz/*.json
function collection<T>(name: string): T[] {
  const extras = Object.keys(json)
    .filter((k) => k.startsWith(`/content/${name}/`))
    .sort()
    .flatMap((k) => json[k] as T[]);
  return [...file<T[]>(`${name}.json`), ...extras];
}

const moduleIndex = file<{ modules: { id: number; file: string }[] }>('modules/index.json');

export const modules: Module[] = moduleIndex.modules.map((e) => file<Module>(`modules/${e.file}`));
export const courses = collection<Course>('courses');
export const sources = collection<Source>('sources');
export const sqlTasks = collection<SqlTask>('sql-tasks');
export const quiz = collection<QuizQuestion>('quiz');
export const flashcards = collection<Flashcard>('flashcards');
export const mockQuestions = collection<MockQuestion>('mock-interview');
export const pythonExercises = collection<PythonExercise>('python-exercises');
export const diagnostics: Diagnostic[] = Object.keys(json)
  .filter((k) => k.startsWith('/content/diagnostics/'))
  .sort()
  .map((k) => json[k] as Diagnostic)
  .sort((a, b) => a.moduleId - b.moduleId);
export const assessment = file<Assessment>('assessment.json');
export const program = file<Program>('program.json');
export const site = file<Site>('site.json');
export const prompts = file<Prompts>('prompts.json');

export function moduleById(id: number): Module | undefined {
  return modules.find((m) => m.id === id);
}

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

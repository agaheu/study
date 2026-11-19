// Validates every file under content/ against content/schema and checks cross-references.
// Usage: npm run validate:content
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv';
import { load as yamlLoad } from 'js-yaml';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', 'content');

// Collections: base file + optional extra files in a same-named folder (e.g. quiz/*.json).
export const COLLECTIONS = {
  quiz: 'quiz-question',
  flashcards: 'flashcard',
  'mock-interview': 'mock-question',
  'python-exercises': 'python-exercise',
  'sql-tasks': 'sql-task',
  courses: 'course',
  sources: 'source',
};
const SINGLES = { 'assessment.json': 'assessment', 'program.json': 'program', 'site.json': 'site', 'prompts.json': 'prompts' };

function walk(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

export function parseFrontmatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
  if (!m) return { data: null, body: text };
  return { data: yamlLoad(m[1]), body: m[2] };
}

export function validateContent(root = ROOT) {
  const errors = [];
  const ajv = new Ajv({ allErrors: true });
  for (const f of readdirSync(join(root, 'schema'))) {
    ajv.addSchema(JSON.parse(readFileSync(join(root, 'schema', f), 'utf8')));
  }
  const check = (schemaId, data, file) => {
    const v = ajv.getSchema(schemaId);
    if (!v(data)) for (const e of v.errors) errors.push(`${file}: ${e.instancePath || '/'} ${e.message}`);
  };
  const load = (file) => {
    try {
      return JSON.parse(readFileSync(file, 'utf8'));
    } catch (e) {
      errors.push(`${relative(root, file)}: geçersiz JSON (${e.message})`);
      return undefined;
    }
  };

  const items = {};
  const modules = [];
  const diagnostics = [];

  for (const file of walk(root)) {
    const rel = relative(root, file).split('\\').join('/');
    if (rel.startsWith('schema/') || rel === 'CHANGELOG.md' || rel === 'sql-seed.sql') continue;
    if (rel.startsWith('pages/') && rel.endsWith('.md')) {
      const { data } = parseFrontmatter(readFileSync(file, 'utf8'));
      if (!data) errors.push(`${rel}: frontmatter (---) eksik`);
      else check('page', data, rel);
      continue;
    }
    if (!rel.endsWith('.json')) {
      errors.push(`${rel}: beklenmeyen dosya`);
      continue;
    }
    const data = load(file);
    if (data === undefined) continue;
    const [head, ...rest] = rel.replace(/\.json$/, '').split('/');
    if (SINGLES[rel]) check(SINGLES[rel], data, rel);
    else if (COLLECTIONS[head] && (rest.length === 0 || rest.length === 1)) {
      if (!Array.isArray(data)) {
        errors.push(`${rel}: bir dizi (array) olmalı`);
        continue;
      }
      data.forEach((it, i) => check(COLLECTIONS[head], it, `${rel}[${i}]`));
      (items[head] ??= []).push(...data.map((it) => ({ ...it, _file: rel })));
    } else if (rel === 'modules/index.json') check('module-index', data, rel);
    else if (head === 'modules' && rest.length === 1) {
      check('module', data, rel);
      modules.push({ ...data, _file: rel });
    } else if (head === 'diagnostics' && rest.length === 1) {
      check('diagnostic', data, rel);
      diagnostics.push({ ...data, _file: rel });
    } else errors.push(`${rel}: hangi şemaya ait olduğu bilinmiyor (CONTENT_AUTHORING.md'ye bak)`);
  }

  // cross-reference checks
  const index = existsSync(join(root, 'modules/index.json')) ? load(join(root, 'modules/index.json')) : null;
  if (!index) errors.push('modules/index.json eksik');
  const moduleIds = new Set(modules.map((m) => m.id));
  if (index?.modules) {
    for (const e of index.modules) {
      const m = modules.find((x) => x._file === `modules/${e.file}`);
      if (!m) errors.push(`modules/index.json: ${e.file} dosyası yok`);
      else if (m.id !== e.id || m.slug !== e.slug) errors.push(`modules/index.json: ${e.file} id/slug uyuşmuyor`);
    }
    for (const m of modules) {
      if (!index.modules.some((e) => `modules/${e.file}` === m._file))
        errors.push(`${m._file}: modules/index.json'da listelenmemiş`);
    }
  }
  for (const [name, list] of Object.entries(items)) {
    const seen = new Set();
    for (const it of list) {
      const key = it.id ?? it.url;
      if (seen.has(key)) errors.push(`${it._file}: tekrar eden id "${key}" (${name})`);
      seen.add(key);
      if (it.moduleId !== undefined && !moduleIds.has(it.moduleId)) errors.push(`${it._file}: moduleId ${it.moduleId} yok`);
    }
  }
  for (const q of items.quiz ?? []) {
    if (q.answerIndex >= q.options.length) errors.push(`${q._file}: ${q.id} answerIndex seçenek sayısından büyük`);
  }
  const taskIds = new Set((items['sql-tasks'] ?? []).map((t) => t.id));
  const quizIds = new Set((items.quiz ?? []).map((q) => q.id));
  for (const m of modules) {
    for (const p of m.prerequisites ?? []) if (!moduleIds.has(p)) errors.push(`${m._file}: prerequisite ${p} yok`);
    const pool = m.evidence?.kind === 'sql-tasks' ? taskIds : m.evidence?.kind === 'quiz' ? quizIds : null;
    if (pool) for (const r of m.evidence.ref) if (!pool.has(r)) errors.push(`${m._file}: evidence ref "${r}" yok`);
    if (pool && m.evidence.ref.length === 0) errors.push(`${m._file}: evidence ref boş`);
  }
  for (const d of diagnostics) if (!moduleIds.has(d.moduleId)) errors.push(`${d._file}: moduleId ${d.moduleId} yok`);
  const program = existsSync(join(root, 'program.json')) ? load(join(root, 'program.json')) : null;
  for (const w of program?.weeks ?? [])
    for (const id of w.moduleIds) if (!moduleIds.has(id)) errors.push(`program.json: hafta ${w.n} modül ${id} yok`);
  const assessment = existsSync(join(root, 'assessment.json')) ? load(join(root, 'assessment.json')) : null;
  if (assessment) {
    const skills = new Set(assessment.skills.map((s) => s.key));
    for (const r of assessment.rules) {
      if (!moduleIds.has(r.moduleId)) errors.push(`assessment.json: rule modül ${r.moduleId} yok`);
      for (const q of r.requires) if (!skills.has(q.skill)) errors.push(`assessment.json: beceri "${q.skill}" yok`);
    }
    for (const id of moduleIds)
      if (!(id in assessment.moduleStartWeek)) errors.push(`assessment.json: moduleStartWeek modül ${id} eksik`);
  }
  if (!existsSync(join(root, 'sql-seed.sql'))) errors.push('sql-seed.sql eksik');

  return {
    errors,
    counts: Object.fromEntries([
      ...Object.entries(items).map(([k, v]) => [k, v.length]),
      ['modules', modules.length],
      ['diagnostics', diagnostics.length],
    ]),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { errors, counts } = validateContent();
  if (errors.length) {
    console.error(`validate:content — ${errors.length} hata:\n  ` + errors.join('\n  '));
    process.exit(1);
  }
  console.log('validate:content OK', counts);
}

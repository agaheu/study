// Runs Python lab exercises in Pyodide and compares result variables with a reference run.
// Shared by the browser worker and the Node tests; works on any Pyodide instance.
import type { PyodideAPI } from 'pyodide';
import type { PythonExercise } from '../types';

export interface PyRunResult {
  stdout: string;
  error: string | null;
}
export interface PyCheckResult extends PyRunResult {
  ok: boolean;
  problems: string[];
}
type PyDict = NonNullable<Parameters<PyodideAPI['runPythonAsync']>[1]>['globals'] & { destroy(): void };

export interface PyCheckSpec {
  setups: string[];
  reference: string;
  vars: NonNullable<PythonExercise['check']>['vars'];
}

// Comparison mirrors the SQL sandbox: row order ignored, numbers rounded to 2 decimals,
// column names case-insensitive. Messages never reveal expected values.
const HARNESS = String.raw`
import json, math, numbers

def _vkm_is_num(v):
    return isinstance(v, numbers.Number) and not isinstance(v, bool)

def _vkm_cell(v):
    if hasattr(v, "item") and not isinstance(v, (str, bytes)):
        try:
            v = v.item()
        except Exception:
            pass
    if v is None:
        return None
    if isinstance(v, float) and math.isnan(v):
        return None
    if isinstance(v, bool):
        return v
    if _vkm_is_num(v):
        return round(float(v), 2)
    s = str(v)
    return None if s in ("NaT", "nan", "<NA>") else s

def _vkm_frame(x, columns):
    import pandas as pd
    if isinstance(x, pd.Series):
        x = x.to_frame()
    if not isinstance(x, pd.DataFrame):
        return None, "DataFrame bekleniyordu, " + type(x).__name__ + " bulundu"
    df = x.copy()
    named = any(n is not None for n in df.index.names)
    df = df.reset_index() if named else df.reset_index(drop=True)
    df.columns = [str(c).lower() for c in df.columns]
    if columns:
        missing = [c for c in columns if c.lower() not in df.columns]
        if missing:
            return None, "eksik sütun: " + ", ".join(missing)
        df = df[[c.lower() for c in columns]]
    return df, None

def _vkm_rows(df):
    rows = [[_vkm_cell(v) for v in r] for r in df.itertuples(index=False, name=None)]
    rows.sort(key=lambda r: json.dumps(r, default=str))
    return rows

def _vkm_items(x):
    if isinstance(x, dict):
        rows = [[_vkm_cell(k), _vkm_cell(v)] for k, v in x.items()]
    else:
        rows = [[_vkm_cell(v)] for v in x]
    rows.sort(key=lambda r: json.dumps(r, default=str))
    return rows

def _vkm_hits(a, b):
    pool = {}
    for r in a:
        k = json.dumps(r, default=str)
        pool[k] = pool.get(k, 0) + 1
    hit = 0
    for r in b:
        k = json.dumps(r, default=str)
        if pool.get(k, 0) > 0:
            pool[k] -= 1
            hit += 1
    return hit

def _vkm_compare(user, ref, spec_json):
    spec = json.loads(spec_json)
    problems = []
    cands = ref.get("_vkm_candidates")
    for v in spec:
        name = v["name"]
        if name not in user:
            problems.append("\x60" + name + "\x60 bulunamadı: sonucu \x60" + name + "\x60 adlı değişkene ata.")
            continue
        u = user[name]
        if cands is not None:
            options = [c[name] for c in cands if name in c]
        elif name in ref:
            options = [ref[name]]
        else:
            options = []
        if not options:
            problems.append("Referans çözümde \x60" + name + "\x60 yok (içerik hatası).")
            continue
        r0 = options[0]
        if isinstance(r0, dict) or isinstance(r0, (list, tuple, set)):
            kind = "sözlük" if isinstance(r0, dict) else "liste"
            if isinstance(r0, dict) != isinstance(u, dict) or not isinstance(u, (dict, list, tuple, set)):
                problems.append("\x60" + name + "\x60 bir " + kind + " olmalı, " + type(u).__name__ + " bulundu.")
                continue
            a, b = _vkm_items(u), _vkm_items(r0)
            if a != b:
                hit = _vkm_hits(a, b)
                unit = "anahtar" if kind == "sözlük" else "eleman"
                problems.append("\x60" + name + "\x60 eşleşmedi: beklenen " + str(len(b)) + " " + unit + ", senin " + str(len(a)) + "; " + str(hit) + " tanesi tutuyor.")
            continue
        if _vkm_is_num(r0):
            if not _vkm_is_num(u):
                problems.append("\x60" + name + "\x60 bir sayı olmalı, " + type(u).__name__ + " bulundu.")
                continue
            tol = v.get("tolerance", 0.01)
            f = (lambda x: abs(float(x))) if v.get("abs") else (lambda x: float(x))
            if not any(abs(f(u) - f(o)) <= tol for o in options):
                problems.append("\x60" + name + "\x60 = " + format(float(u), ".4g") + " beklenen değerle eşleşmedi (tolerans ±" + str(tol) + ").")
            continue
        for col, want in (v.get("dtypes") or {}).items():
            cols = list(getattr(u, "columns", []))
            if col not in cols:
                problems.append("\x60" + name + "\x60: '" + col + "' sütunu yok.")
            elif not str(u[col].dtype).startswith(want):
                problems.append("\x60" + name + "['" + col + "']\x60 tipi " + want + " olmalı, senin: " + str(u[col].dtype) + ".")
        ud, err = _vkm_frame(u, v.get("columns"))
        if err:
            problems.append("\x60" + name + "\x60: " + err)
            continue
        rd, err = _vkm_frame(r0, v.get("columns"))
        if err:
            problems.append("Referans \x60" + name + "\x60: " + err + " (içerik hatası).")
            continue
        if sorted(ud.columns) != sorted(rd.columns):
            problems.append("\x60" + name + "\x60 sütunları farklı — beklenen: " + ", ".join(rd.columns) + " · senin: " + ", ".join(ud.columns))
            continue
        a, b = _vkm_rows(ud[list(rd.columns)]), _vkm_rows(rd)
        if a != b:
            pool = {}
            for r in a:
                k = json.dumps(r, default=str)
                pool[k] = pool.get(k, 0) + 1
            hit = 0
            for r in b:
                k = json.dumps(r, default=str)
                if pool.get(k, 0) > 0:
                    pool[k] -= 1
                    hit += 1
            problems.append("\x60" + name + "\x60 değerleri eşleşmedi: beklenen " + str(len(b)) + " satır, senin " + str(len(a)) + " satır; " + str(hit) + " satır tutuyor.")
    return json.dumps({"ok": not problems, "problems": problems})
`;

/** Writes the lab CSVs into the working directory and installs the comparison helpers. */
export async function prepare(py: PyodideAPI, files: Record<string, string>): Promise<void> {
  for (const [name, text] of Object.entries(files)) py.FS.writeFile(name, text);
  await py.runPythonAsync(HARNESS);
}

/** Last lines of a Python traceback without Pyodide's internal frames. */
export function formatPyError(e: unknown): string {
  const lines = String((e as Error)?.message ?? e)
    .split('\n')
    .filter((l) => l.trim() && !l.includes('/lib/python') && !l.includes('_pyodide'));
  return lines.slice(-6).join('\n');
}

async function exec(
  py: PyodideAPI,
  codes: string[],
  user: string | null,
  onStatus?: (s: string) => void,
): Promise<{ ns: PyDict; stdout: string; error: string | null }> {
  const ns = py.globals.get('dict')() as PyDict;
  let stdout = '';
  let capture = false;
  py.setStdout({ batched: (s: string) => capture && (stdout += s + '\n') });
  py.setStderr({ batched: (s: string) => capture && (stdout += s + '\n') });
  try {
    for (const c of codes) {
      await py.loadPackagesFromImports(c, { messageCallback: (m: string) => onStatus?.(m) });
      await py.runPythonAsync(c, { globals: ns });
    }
  } catch (e) {
    return { ns, stdout, error: 'Hazırlık kodu çalışmadı (içerik hatası): ' + formatPyError(e) };
  }
  if (user !== null) {
    capture = true;
    try {
      await py.loadPackagesFromImports(user, { messageCallback: (m: string) => onStatus?.(m) });
      await py.runPythonAsync(user, { globals: ns });
    } catch (e) {
      return { ns, stdout, error: formatPyError(e) };
    } finally {
      capture = false;
    }
  }
  return { ns, stdout, error: null };
}

export async function runUser(
  py: PyodideAPI,
  code: string,
  setups: string[],
  onStatus?: (s: string) => void,
): Promise<PyRunResult> {
  const r = await exec(py, setups, code, onStatus);
  r.ns.destroy();
  return { stdout: r.stdout, error: r.error };
}

export async function checkExercise(
  py: PyodideAPI,
  code: string,
  spec: PyCheckSpec,
  onStatus?: (s: string) => void,
): Promise<PyCheckResult> {
  const ref = await exec(py, [...spec.setups, spec.reference], null, onStatus);
  if (ref.error) {
    ref.ns.destroy();
    return { ok: false, problems: [ref.error], stdout: '', error: null };
  }
  const user = await exec(py, spec.setups, code, onStatus);
  try {
    if (user.error) return { ok: false, problems: [], stdout: user.stdout, error: user.error };
    const out = JSON.parse(py.globals.get('_vkm_compare')(user.ns, ref.ns, JSON.stringify(spec.vars)) as string);
    return { ok: out.ok, problems: out.problems, stdout: user.stdout, error: null };
  } finally {
    user.ns.destroy();
    ref.ns.destroy();
  }
}

/** Reference code of the exercises listed in `check.setup`, dependencies first. */
export function setupChain(ex: PythonExercise, all: PythonExercise[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const visit = (id: string) => {
    if (seen.has(id)) return;
    seen.add(id);
    const e = all.find((x) => x.id === id);
    if (!e) return;
    for (const s of e.check?.setup ?? []) visit(s);
    out.push(e.solution);
  };
  for (const s of ex.check?.setup ?? []) visit(s);
  return out;
}

export function checkSpec(ex: PythonExercise, all: PythonExercise[]): PyCheckSpec | null {
  if (!ex.check) return null;
  return { setups: setupChain(ex, all), reference: ex.check.reference ?? ex.solution, vars: ex.check.vars };
}

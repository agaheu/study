// Runs Pyodide off the main thread so long or endless user code cannot freeze the page.
import type { PyodideAPI } from 'pyodide';
import { checkExercise, prepare, runUser, type PyCheckSpec } from './python-check';

export type WorkerRequest =
  | { id: number; type: 'init'; indexURL: string; files: Record<string, string> }
  | { id: number; type: 'run'; code: string; setups: string[] }
  | { id: number; type: 'check'; code: string; spec: PyCheckSpec };

const ctx = self as unknown as {
  postMessage(m: unknown): void;
  onmessage: ((e: MessageEvent<WorkerRequest>) => void) | null;
};
let py: PyodideAPI | null = null;

function status(msg: string) {
  const loading = /^Loading (.+)$/.exec(msg);
  if (loading) ctx.postMessage({ type: 'status', text: `Paket indiriliyor: ${loading[1]} (ilk seferde biraz sürer)` });
}

ctx.onmessage = async (e) => {
  const req = e.data;
  try {
    if (req.type === 'init') {
      ctx.postMessage({ type: 'status', text: 'Python yükleniyor…' });
      const mod = (await import(/* @vite-ignore */ `${req.indexURL}pyodide.mjs`)) as typeof import('pyodide');
      py = await mod.loadPyodide({ indexURL: req.indexURL });
      ctx.postMessage({ type: 'status', text: 'pandas yükleniyor…' });
      await py.loadPackage(['pandas'], { messageCallback: status });
      await prepare(py, req.files);
      ctx.postMessage({ id: req.id, ok: true, result: null });
    } else if (!py) {
      throw new Error('Python hazır değil');
    } else if (req.type === 'run') {
      ctx.postMessage({ id: req.id, ok: true, result: await runUser(py, req.code, req.setups, status) });
    } else {
      ctx.postMessage({ id: req.id, ok: true, result: await checkExercise(py, req.code, req.spec, status) });
    }
  } catch (err) {
    ctx.postMessage({ id: req.id, ok: false, error: String((err as Error)?.message ?? err) });
  }
};

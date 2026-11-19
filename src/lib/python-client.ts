// Main-thread side of the Python worker: lazy start, request/response, timeout → restart.
import type { PyCheckResult, PyCheckSpec, PyRunResult } from './python-check';

const INIT_TIMEOUT_MS = 180_000;
export const RUN_TIMEOUT_MS = 90_000;

type Pending = { resolve: (v: unknown) => void; reject: (e: Error) => void; timer: ReturnType<typeof setTimeout> };
let worker: Worker | null = null;
let ready: Promise<void> | null = null;
let seq = 0;
const pending = new Map<number, Pending>();
let statusListener: ((text: string) => void) | null = null;

export function onPythonStatus(fn: ((text: string) => void) | null) {
  statusListener = fn;
}

export function stopPython(reason = 'Python durduruldu.') {
  worker?.terminate();
  worker = null;
  ready = null;
  for (const p of pending.values()) {
    clearTimeout(p.timer);
    p.reject(new Error(reason));
  }
  pending.clear();
}

function spawn() {
  worker = new Worker(new URL('./python.worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (e: MessageEvent) => {
    const m = e.data;
    if (m.type === 'status') return statusListener?.(m.text);
    const p = pending.get(m.id);
    if (!p) return;
    pending.delete(m.id);
    clearTimeout(p.timer);
    if (m.ok) p.resolve(m.result);
    else p.reject(new Error(m.error));
  };
  worker.onerror = (e) => stopPython(`Python çalışanı hata verdi: ${e.message}`);
}

function call<T>(msg: Record<string, unknown>, timeoutMs: number, timeoutText: string): Promise<T> {
  if (!worker) spawn();
  const id = ++seq;
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => stopPython(timeoutText), timeoutMs);
    pending.set(id, { resolve: resolve as (v: unknown) => void, reject, timer });
    worker!.postMessage({ ...msg, id });
  });
}

export const pythonReady = () => ready !== null;

export function ensurePython(files: () => Promise<Record<string, string>>): Promise<void> {
  ready ??= (async () => {
    const indexURL = new URL(`${import.meta.env.BASE_URL}pyodide/`, location.href).href;
    await call<null>({ type: 'init', indexURL, files: await files() }, INIT_TIMEOUT_MS, 'Python yüklenemedi (zaman aşımı).');
  })();
  ready.catch(() => (ready = null));
  return ready;
}

const tooLong = `Kod ${RUN_TIMEOUT_MS / 1000} sn içinde bitmedi (sonsuz döngü olabilir); Python yeniden başlatılacak.`;
export const runPython = (code: string, setups: string[]) =>
  call<PyRunResult>({ type: 'run', code, setups }, RUN_TIMEOUT_MS, tooLong);
export const checkPython = (code: string, spec: PyCheckSpec) =>
  call<PyCheckResult>({ type: 'check', code, spec }, RUN_TIMEOUT_MS, tooLong);

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import CopyButton from '../components/CopyButton.vue';
import Md from '../components/Md.vue';
import { site } from '../lib/content';
import { downloadText } from '../lib/clipboard';
import { passCountsAsEvidence, SOLUTION_COOLDOWN_MS } from '../lib/progress-format';
import { checkSpec, type PyCheckResult } from '../lib/python-check';
import { checkPython, ensurePython, onPythonStatus, pythonReady, runPython } from '../lib/python-client';
import { getSandboxDb } from '../lib/sandbox';
import { runSQL, toCSV } from '../lib/sql';
import { useProgress } from '../stores/progress';

const props = defineProps<{ exId?: string }>();
const router = useRouter();
const p = useProgress();
const exercises = p.tc.pythonExercises;
const BLANK = '# Kodunu buraya yaz\n';
const PASTE_MIN = 40;

const exId = computed({
  get: () => (props.exId && exercises.some((x) => x.id === props.exId) ? props.exId : (exercises[0]?.id ?? '')),
  set: (v: string) => router.replace(`/lab/python/${v}`),
});
const ex = computed(() => exercises.find((x) => x.id === exId.value) ?? null);
const prog = computed(() => (ex.value ? p.tp.python[ex.value.id] : undefined));
const cooling = computed(() => !!prog.value?.solutionViewedAt && !prog.value.evidenceAt);
const coolUntil = computed(() =>
  prog.value?.solutionViewedAt ? new Date(Date.parse(prog.value.solutionViewedAt) + SOLUTION_COOLDOWN_MS) : null,
);
const fmt = (d: Date | null) =>
  d ? d.toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
const setupTitles = computed(() => (ex.value?.check?.setup ?? []).map((id) => exercises.find((x) => x.id === id)?.title ?? id));
const mark = (id: string) => {
  const t = p.tp.python[id];
  return t?.evidenceAt ? ' ✓' : t?.passedAt ? ' (çözüm görüldü)' : '';
};

// ---- editor drafts (not kept while a seen solution is cooling down, Z5) ----
const draftKey = (id: string) => `vkm:py-draft:${id}`;
const readDraft = (id: string) => {
  try {
    return localStorage.getItem(draftKey(id));
  } catch {
    return null;
  }
};
const dropDraft = (id: string) => {
  try {
    localStorage.removeItem(draftKey(id));
  } catch {
    /* ignore */
  }
};
const code = ref(readDraft(exId.value) ?? BLANK);
const pasted = ref(false);
const showSol = ref(false);
const output = ref<{ stdout: string; error: string | null } | null>(null);
const result = ref<{ cls: string; text: string; problems: string[] } | null>(null);
watch(exId, (id) => {
  code.value = readDraft(id) ?? BLANK;
  pasted.value = false;
  showSol.value = false;
  output.value = null;
  result.value = null;
});
watch(code, (v) => {
  if (cooling.value || !exId.value) return;
  try {
    localStorage.setItem(draftKey(exId.value), v);
  } catch {
    /* ignore */
  }
});
function onPaste(e: ClipboardEvent) {
  if ((e.clipboardData?.getData('text') ?? '').length >= PASTE_MIN) pasted.value = true;
}

// ---- Python runtime ----
const state = ref<'idle' | 'loading' | 'ready' | 'busy' | 'error'>(pythonReady() ? 'ready' : 'idle');
const statusText = ref('');
onPythonStatus((t) => (statusText.value = t));
onBeforeUnmount(() => onPythonStatus(null));

async function csvFiles() {
  const db = await getSandboxDb();
  return {
    'damage_reports.csv': toCSV(runSQL(db, 'SELECT * FROM damage_reports')),
    'shipments.csv': toCSV(runSQL(db, 'SELECT * FROM shipments')),
  };
}
async function start(): Promise<boolean> {
  if (state.value === 'ready') return true;
  state.value = 'loading';
  statusText.value = 'Python başlatılıyor…';
  try {
    await ensurePython(csvFiles);
    state.value = 'ready';
    statusText.value = '';
    return true;
  } catch (e) {
    state.value = 'error';
    statusText.value = (e as Error).message;
    return false;
  }
}
async function guarded<T>(fn: () => Promise<T>): Promise<T | null> {
  if (!(await start())) return null;
  state.value = 'busy';
  try {
    return await fn();
  } catch (e) {
    result.value = { cls: 'msg-bad', text: (e as Error).message, problems: [] };
    return null;
  } finally {
    state.value = pythonReady() ? 'ready' : 'idle';
    statusText.value = '';
  }
}

async function run() {
  if (!ex.value) return;
  result.value = null;
  const spec = checkSpec(ex.value, exercises);
  const r = await guarded(() => runPython(code.value, spec?.setups ?? []));
  if (r) output.value = r;
}

async function check() {
  const e = ex.value;
  const spec = e && checkSpec(e, exercises);
  if (!e || !spec) return;
  const r: PyCheckResult | null = await guarded(() => checkPython(code.value, spec));
  if (!r) return;
  output.value = { stdout: r.stdout, error: r.error };
  if (r.error) {
    result.value = { cls: 'msg-bad', text: 'Kod hata verdi; aşağıdaki hata mesajına bak.', problems: [] };
    return;
  }
  const hadEvidence = !!prog.value?.evidenceAt;
  const evidence = p.recordPythonCheck(e.id, r.ok, { pasted: pasted.value });
  if (!r.ok) result.value = { cls: 'msg-bad', text: 'Eşleşmedi.', problems: r.problems };
  else if (evidence)
    result.value = { cls: 'msg-ok', text: `Doğru.${hadEvidence ? '' : ' Kanıt olarak kaydedildi.'}`, problems: [] };
  else
    result.value = {
      cls: 'msg-warn',
      text: `Doğru, ama çözümü gördüğün için kanıt sayılmadı. ${fmt(coolUntil.value)} sonrasında boş editörde yeniden çöz.`,
      problems: [],
    };
}

function toggleSolution() {
  const e = ex.value;
  if (!e) return;
  if (showSol.value) {
    showSol.value = false;
    return;
  }
  const t = prog.value;
  if (
    !t?.evidenceAt &&
    passCountsAsEvidence(t, new Date()) &&
    !window.confirm(
      'Çözümü görürsen bu alıştırma için kanıt ancak 24 saat sonra, boş editörde yeniden çözünce sayılır. Editördeki taslak silinir. Devam edilsin mi?',
    )
  )
    return;
  if (!t?.evidenceAt) {
    dropDraft(e.id);
    code.value = BLANK;
  }
  p.markPythonSolutionViewed(e.id);
  showSol.value = true;
}

// ---- CSV for working in your own environment ----
const csv = ref('');
const csvErr = ref('');
async function make(table: string, download = false) {
  try {
    const db = await getSandboxDb();
    csv.value = toCSV(runSQL(db, `SELECT * FROM ${table}`));
    if (download) downloadText(`${table}.csv`, csv.value, 'text/csv');
    csvErr.value = '';
  } catch (e) {
    csvErr.value = 'SQL motoru yüklenemedi: ' + (e as Error).message;
  }
}
</script>

<template>
  <div class="card">
    <h3>Python / pandas alıştırmaları</h3>
    <p class="small"><Md :src="site.intros.labPython" /></p>
    <div class="note" :class="state === 'error' ? 'bad' : state === 'ready' || state === 'busy' ? 'ok' : 'info'" role="status">
      <template v-if="state === 'idle'">
        Python henüz yüklenmedi. İlk açılışta yaklaşık 21 MB indirilir (sonra tarayıcı önbelleğinden gelir).
        <button type="button" class="btn sm" style="margin-left: 6px" @click="start">Python'u başlat</button>
      </template>
      <template v-else-if="state === 'loading'">{{ statusText || 'Python yükleniyor…' }}</template>
      <template v-else-if="state === 'busy'">Çalışıyor… {{ statusText }}</template>
      <template v-else-if="state === 'ready'"
        >Python hazır (pandas yüklü; damage_reports.csv ve shipments.csv çalışma klasöründe).</template
      >
      <template v-else
        >Python yüklenemedi: {{ statusText }}
        <button type="button" class="btn sm sec" @click="start">Tekrar dene</button></template
      >
    </div>

    <div v-if="ex" class="stack">
      <div class="toolbar" style="margin: 10px 0 0">
        <label class="sr-only" for="pyex">Alıştırma</label>
        <select id="pyex" v-model="exId" class="auto">
          <option v-for="x in exercises" :key="x.id" :value="x.id">{{ x.title }}{{ mark(x.id) }}</option>
        </select>
        <button type="button" class="btn sm sec" :aria-expanded="showSol" @click="toggleSolution">
          {{ showSol ? 'Çözümü gizle' : 'Çözümü göster' }}
        </button>
        <span class="small">{{ p.stats.pyEvidenced }}/{{ p.stats.pyTotal }} kanıtlı</span>
      </div>
      <p>
        <b>Görev:</b> {{ ex.description }}<template v-if="ex.expectedOutputNote"> {{ ex.expectedOutputNote }}</template>
        <span v-if="prog" class="small">
          (deneme: {{ prog.attempts }}{{ prog.evidenceAt ? ' · kanıtlı ✓' : prog.passedAt ? ' · geçti, kanıt değil' : '' }})
        </span>
      </p>
      <p v-if="ex.check" class="small">
        Kontrol edilen değişken(ler):
        <code v-for="v in ex.check.vars" :key="v.name" style="margin-right: 4px">{{ v.name }}</code>
        <template v-if="setupTitles.length"> · Önce otomatik çalışır: {{ setupTitles.join(', ') }}</template>
      </p>
      <p v-if="cooling" class="note" role="status">
        Bu alıştırmanın çözümünü gördün. Kanıt için {{ fmt(coolUntil) }} sonrasında boş editörde yeniden çöz; o zamana kadar
        editör taslağı saklanmaz.
      </p>
      <label class="sr-only" for="pycode">Python kodu</label>
      <textarea
        id="pycode"
        v-model="code"
        class="sql"
        spellcheck="false"
        autocapitalize="off"
        autocomplete="off"
        autocorrect="off"
        @paste="onPaste"
      ></textarea>
      <div class="toolbar" style="margin-top: 8px">
        <button type="button" class="btn" :disabled="state === 'loading' || state === 'busy'" @click="run">Çalıştır</button>
        <button type="button" class="btn ok" :disabled="state === 'loading' || state === 'busy' || !ex.check" @click="check">
          Kontrol et
        </button>
        <span v-if="result" :class="result.cls" role="status"
          ><b>{{ result.text }}</b></span
        >
      </div>
      <ul v-if="result?.problems.length" class="stack msg-bad" style="padding-left: 18px">
        <li v-for="(pr, i) in result.problems" :key="i">{{ pr }}</li>
      </ul>
      <pre v-if="output?.stdout" class="scroll">{{ output.stdout }}</pre>
      <pre v-if="output?.error" class="scroll" style="border-left: 4px solid var(--bad)">{{ output.error }}</pre>
      <template v-if="showSol">
        <div class="row"><CopyButton :text="ex.solution" label="Çözümü kopyala" /></div>
        <pre class="scroll">{{ ex.solution }}</pre>
      </template>
    </div>
  </div>

  <div class="card">
    <h3>Kendi ortamında çalışmak için CSV</h3>
    <div class="toolbar">
      <button type="button" class="btn sm sec" @click="make('damage_reports')">damage_reports CSV'sini üret</button>
      <button type="button" class="btn sm sec" @click="make('shipments')">shipments CSV'sini üret</button>
      <button type="button" class="btn sm sec" @click="make('damage_reports', true)">damage_reports.csv indir</button>
      <button type="button" class="btn sm sec" @click="make('shipments', true)">shipments.csv indir</button>
    </div>
    <p v-if="csvErr" class="msg-bad">{{ csvErr }}</p>
    <label class="sr-only" for="pycsv">CSV</label>
    <textarea
      id="pycsv"
      :value="csv"
      style="min-height: 90px"
      readonly
      placeholder="CSV burada görünür; kopyalayıp dosyaya kaydet."
    ></textarea>
  </div>
</template>

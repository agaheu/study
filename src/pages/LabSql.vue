<script setup lang="ts">
import { computed, onMounted, ref, shallowRef, watch } from 'vue';
import { useRouter } from 'vue-router';
import type { Database } from 'sql.js';
import Md from '../components/Md.vue';
import ResultTable from '../components/ResultTable.vue';
import { site } from '../lib/content';
import { downloadText } from '../lib/clipboard';
import { passCountsAsEvidence, SOLUTION_COOLDOWN_MS } from '../lib/progress-format';
import { getSandboxDb } from '../lib/sandbox';
import { compare, listTables, runSQL, tableCounts, toCSV, type Result } from '../lib/sql';
import { useProgress } from '../stores/progress';

const props = defineProps<{ taskId?: string }>();
const router = useRouter();
const p = useProgress();
const FREE = 'serbest';
const BLANK = 'SELECT * FROM depots;';
const PASTE_MIN = 40;

const sqlTasks = computed(() => p.tc.sqlTasks);
const db = shallowRef<Database | null>(null);
const status = ref<{ kind: 'info' | 'ok' | 'bad'; text: string }>({ kind: 'info', text: 'SQL motoru yükleniyor…' });
const tables = ref<string[]>([]);
const taskId = computed({
  get: () =>
    props.taskId && (props.taskId === FREE || sqlTasks.value.some((t) => t.id === props.taskId))
      ? props.taskId
      : (sqlTasks.value[0]?.id ?? FREE),
  set: (v: string) => router.replace(`/lab/sql/${v}`),
});
const task = computed(() => sqlTasks.value.find((t) => t.id === taskId.value) ?? null);
const tprog = computed(() => (task.value ? p.tp.sqlTasks[task.value.id] : undefined));
/** Z5: solution was opened and no evidence yet → drafts are not kept, and a pass counts only after the cooldown. */
const cooling = computed(() => !!tprog.value?.solutionViewedAt && !tprog.value.evidenceAt);
const coolUntil = computed(() =>
  tprog.value?.solutionViewedAt ? new Date(Date.parse(tprog.value.solutionViewedAt) + SOLUTION_COOLDOWN_MS) : null,
);
const fmt = (d: Date | null) =>
  d ? d.toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';

const draftKey = (id: string) => `vkm:sql-draft:${id}`;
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
const sql = ref('');
const pasted = ref(false);
watch(taskId, (id) => {
  sql.value = readDraft(id) ?? BLANK;
  result.value = null;
  msg.value = null;
  showSol.value = false;
  pasted.value = false;
});
watch(sql, (v) => {
  if (cooling.value) return;
  try {
    localStorage.setItem(draftKey(taskId.value), v);
  } catch {
    /* ignore */
  }
});
function onPaste(e: ClipboardEvent) {
  if ((e.clipboardData?.getData('text') ?? '').length >= PASTE_MIN) pasted.value = true;
}

const result = shallowRef<Result | null>(null);
const msg = ref<{ cls: string; text: string } | null>(null);
const showSol = ref(false);

function toggleSolution() {
  if (!task.value) return;
  if (showSol.value) {
    showSol.value = false;
    return;
  }
  const t = tprog.value;
  const needsWarning = !t?.evidenceAt && passCountsAsEvidence(t, new Date());
  if (
    needsWarning &&
    !window.confirm(
      'Çözümü görürsen bu görev için kanıt ancak 24 saat sonra, boş editörde yeniden çözünce sayılır. Editördeki taslak silinir. Devam edilsin mi?',
    )
  )
    return;
  if (!t?.evidenceAt) {
    dropDraft(task.value.id);
    sql.value = BLANK;
  }
  p.markSolutionViewed(task.value.id);
  showSol.value = true;
}

onMounted(async () => {
  sql.value = readDraft(taskId.value) ?? BLANK;
  try {
    db.value = await getSandboxDb();
    tables.value = listTables(db.value);
    const c = tableCounts(db.value, tables.value);
    status.value = {
      kind: 'ok',
      text: `SQL motoru hazır. ${c.depots} depo · ${c.customers} müşteri · ${c.containers} konteyner · ${c.shipments} sevkiyat · ${c.damage_reports} hasar raporu.`,
    };
    csvTable.value = tables.value.includes('damage_reports') ? 'damage_reports' : tables.value[0];
  } catch (e) {
    status.value = {
      kind: 'bad',
      text: `SQL motoru başlatılamadı: ${(e as Error).message}. Sorguları SQLite/DB Fiddle üzerinde çalıştırabilirsin; görevler ve çözümler yine kullanılabilir.`,
    };
  }
});

function run() {
  if (!db.value) return;
  try {
    const res = runSQL(db.value, sql.value);
    result.value = res;
    msg.value = { cls: 'small', text: `${res.values.length} satır` };
  } catch (e) {
    result.value = null;
    msg.value = { cls: 'msg-bad', text: 'Hata: ' + (e as Error).message };
  }
}

function check() {
  if (!db.value || !task.value) return;
  try {
    const mine = runSQL(db.value, sql.value);
    result.value = mine;
    const out = compare(mine, runSQL(db.value, task.value.solution));
    const hadEvidence = !!tprog.value?.evidenceAt;
    const evidence = p.recordSqlCheck(task.value.id, out.kind === 'ok', { pasted: pasted.value });
    if (out.kind === 'ok')
      msg.value = evidence
        ? {
            cls: 'msg-ok',
            text: `Doğru. Satır sırası bağımsız karşılaştırıldı.${hadEvidence ? '' : ' Kanıt olarak kaydedildi.'}`,
          }
        : {
            cls: 'msg-warn',
            text: `Doğru, ama çözümü gördüğün için kanıt sayılmadı. ${fmt(coolUntil.value)} sonrasında boş editörde yeniden çöz.`,
          };
    else if (out.kind === 'columns')
      msg.value = { cls: 'msg-warn', text: 'Veri doğru, sütun adları/sırası farklı. Görevdeki sütun adlarını kullan.' };
    else
      msg.value = {
        cls: 'msg-bad',
        text: `Eşleşmedi. Beklenen: ${out.expectedRows} satır, senin: ${out.actualRows} satır. Grain, filtre ve NULL mantığını kontrol et.`,
      };
  } catch (e) {
    msg.value = { cls: 'msg-bad', text: 'Hata: ' + (e as Error).message };
  }
}

function onKey(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    e.preventDefault();
    run();
  }
}

const csvTable = ref('damage_reports');
const csv = ref('');
function makeCsv() {
  if (!db.value) return;
  csv.value = toCSV(runSQL(db.value, `SELECT * FROM ${csvTable.value}`));
}
function downloadCsv() {
  if (!csv.value) makeCsv();
  downloadText(`${csvTable.value}.csv`, csv.value, 'text/csv');
}
const evidencedCount = computed(() => sqlTasks.value.filter((t) => p.tp.sqlTasks[t.id]?.evidenceAt).length);
const mark = (id: string) => {
  const t = p.tp.sqlTasks[id];
  return t?.evidenceAt ? ' ✓' : t?.passedAt ? ' (çözüm görüldü)' : '';
};
</script>

<template>
  <div class="card">
    <h3>SQL Sandbox <span class="pill">SQLite · tarayıcıda çalışır</span></h3>
    <p class="small"><Md :src="site.intros.labSql" /></p>
    <div class="note" :class="status.kind" role="status">{{ status.text }}</div>
    <details>
      <summary>Şema</summary>
      <pre class="scroll">{{ site.sqlSchema }}</pre>
    </details>
    <div class="toolbar" style="margin-top: 10px">
      <label class="hidden" for="task">Görev</label>
      <select id="task" v-model="taskId" class="auto">
        <option v-for="t in sqlTasks" :key="t.id" :value="t.id">{{ t.title }}{{ mark(t.id) }}</option>
        <option :value="FREE">Serbest çalışma</option>
      </select>
      <button type="button" class="btn sm sec" :disabled="!task" :aria-expanded="showSol" @click="toggleSolution">
        {{ showSol ? 'Çözümü gizle' : 'Çözümü göster' }}
      </button>
      <span class="small">{{ evidencedCount }}/{{ sqlTasks.length }} kanıtlı</span>
    </div>
    <p>
      <b>Görev:</b> {{ task ? task.description : 'İstediğin sorguyu yaz. Kontrol yok.' }}
      <span v-if="tprog" class="small">
        (deneme: {{ tprog.attempts }}{{ tprog.evidenceAt ? ' · kanıtlı ✓' : tprog.passedAt ? ' · geçti, kanıt değil' : '' }})
      </span>
    </p>
    <p v-if="cooling" class="note" role="status">
      Bu görevin çözümünü gördün. Kanıt için {{ fmt(coolUntil) }} sonrasında boş editörde yeniden çöz; o zamana kadar editör
      taslağı saklanmaz.
    </p>
    <label class="hidden" for="sqlin">SQL</label>
    <textarea
      id="sqlin"
      v-model="sql"
      class="sql"
      spellcheck="false"
      autocapitalize="off"
      autocomplete="off"
      autocorrect="off"
      @keydown="onKey"
      @paste="onPaste"
    ></textarea>
    <div class="toolbar" style="margin-top: 8px">
      <button type="button" class="btn" :disabled="!db" @click="run">Çalıştır</button>
      <button type="button" class="btn ok" :disabled="!db || !task" @click="check">Kontrol et</button>
      <span v-if="msg" :class="msg.cls" role="status"
        ><b v-if="msg.cls !== 'small'">{{ msg.text }}</b
        ><template v-else>{{ msg.text }}</template></span
      >
    </div>
    <p class="small" style="margin: 0">İpucu: Ctrl/⌘ + Enter çalıştırır.</p>
    <ResultTable :result="result" />
    <pre v-if="showSol && task" class="scroll">{{ task.solution }}</pre>
  </div>

  <div class="card">
    <h3>CSV dışa aktar</h3>
    <div class="toolbar">
      <label class="hidden" for="csvt">Tablo</label>
      <select id="csvt" v-model="csvTable" class="auto">
        <option v-for="t in tables" :key="t" :value="t">{{ t }}</option>
      </select>
      <button type="button" class="btn sm sec" :disabled="!db" @click="makeCsv">CSV metnini üret</button>
      <button type="button" class="btn sm sec" :disabled="!db" @click="downloadCsv">CSV indir</button>
    </div>
    <label class="hidden" for="csvout">CSV</label>
    <textarea
      id="csvout"
      :value="csv"
      style="min-height: 90px"
      readonly
      placeholder="CSV burada görünür; kopyalayıp dosyaya kaydet."
    ></textarea>
  </div>
</template>

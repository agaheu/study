<script setup lang="ts">
import { computed, onMounted, ref, shallowRef, watch } from 'vue';
import { useRouter } from 'vue-router';
import type { Database } from 'sql.js';
import Md from '../components/Md.vue';
import ResultTable from '../components/ResultTable.vue';
import { site, sqlTasks } from '../lib/content';
import { downloadText } from '../lib/clipboard';
import { getSandboxDb } from '../lib/sandbox';
import { compare, listTables, runSQL, tableCounts, toCSV, type Result } from '../lib/sql';
import { useProgress } from '../stores/progress';

const props = defineProps<{ taskId?: string }>();
const router = useRouter();
const p = useProgress();
const FREE = 'serbest';

const db = shallowRef<Database | null>(null);
const status = ref<{ kind: 'info' | 'ok' | 'bad'; text: string }>({ kind: 'info', text: 'SQL motoru yükleniyor…' });
const tables = ref<string[]>([]);
const taskId = computed({
  get: () =>
    props.taskId && (props.taskId === FREE || sqlTasks.some((t) => t.id === props.taskId)) ? props.taskId : sqlTasks[0].id,
  set: (v: string) => router.replace(`/lab/sql/${v}`),
});
const task = computed(() => sqlTasks.find((t) => t.id === taskId.value) ?? null);

const draftKey = (id: string) => `vkm:sql-draft:${id}`;
const readDraft = (id: string) => {
  try {
    return localStorage.getItem(draftKey(id));
  } catch {
    return null;
  }
};
const sql = ref('');
watch(
  taskId,
  (id) => {
    sql.value = readDraft(id) ?? 'SELECT * FROM depots;';
    result.value = null;
    msg.value = null;
    showSol.value = false;
  },
  { immediate: false },
);
watch(sql, (v) => {
  try {
    localStorage.setItem(draftKey(taskId.value), v);
  } catch {
    /* ignore */
  }
});

const result = shallowRef<Result | null>(null);
const msg = ref<{ cls: string; html?: string; text: string } | null>(null);
const showSol = ref(false);

onMounted(async () => {
  sql.value = readDraft(taskId.value) ?? 'SELECT * FROM depots;';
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
    p.recordSqlCheck(task.value.id, out.kind === 'ok');
    if (out.kind === 'ok') msg.value = { cls: 'msg-ok', text: 'Doğru. Satır sırası bağımsız karşılaştırıldı.' };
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
const passedCount = computed(() => sqlTasks.filter((t) => p.data.sqlTasks[t.id]?.passedAt).length);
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
        <option v-for="t in sqlTasks" :key="t.id" :value="t.id">
          {{ t.title }}{{ p.data.sqlTasks[t.id]?.passedAt ? ' ✓' : '' }}
        </option>
        <option :value="FREE">Serbest çalışma</option>
      </select>
      <button type="button" class="btn sm sec" :disabled="!task" :aria-expanded="showSol" @click="showSol = !showSol">
        {{ showSol ? 'Çözümü gizle' : 'Çözümü göster' }}
      </button>
      <span class="small">{{ passedCount }}/{{ sqlTasks.length }} geçti</span>
    </div>
    <p>
      <b>Görev:</b> {{ task ? task.description : 'İstediğin sorguyu yaz. Kontrol yok.' }}
      <span v-if="task && p.data.sqlTasks[task.id]" class="small">
        (deneme: {{ p.data.sqlTasks[task.id].attempts }}{{ p.data.sqlTasks[task.id].passedAt ? ' · geçti ✓' : '' }})
      </span>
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

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import ResultTable from '../components/ResultTable.vue';
import { shortDate } from '../lib/dates';
import { checkSpec } from '../lib/python-check';
import { checkPython, ensurePython, onPythonStatus } from '../lib/python-client';
import { getSandboxDb } from '../lib/sandbox';
import { lastVerified, REVIEW_MIN_AGE_MS } from '../lib/spaced';
import { compare, mismatchMessage, runSQL, toCSV, type Result } from '../lib/sql';
import { useProgress } from '../stores/progress';

const p = useProgress();
const PASTE_MIN = 40;
onMounted(() => p.ensureWeeklyReview());

const review = computed(() => p.currentReview);
const sqlTask = computed(() =>
  review.value?.kind === 'sqlTasks' ? p.tc.sqlTasks.find((t) => t.id === review.value!.id) : undefined,
);
const pyEx = computed(() =>
  review.value?.kind === 'python' ? p.tc.pythonExercises.find((t) => t.id === review.value!.id) : undefined,
);
const item = computed(() => sqlTask.value ?? pyEx.value);
const STATUS: Record<string, string> = {
  pending: 'Bekliyor',
  passed: 'Geçti',
  failed: 'Pes edildi (başarısız)',
  missed: 'Yapılmadı (başarısız)',
};

const code = ref(review.value?.kind === 'python' ? '# Kodunu buraya yaz\n' : '');
const pasted = ref(false);
const busy = ref(false);
const statusText = ref('');
const msg = ref<{ cls: string; text: string; problems?: string[] } | null>(null);
const result = ref<Result | null>(null);
onPythonStatus((t) => (statusText.value = t));
onBeforeUnmount(() => onPythonStatus(null));
function onPaste(e: ClipboardEvent) {
  if ((e.clipboardData?.getData('text') ?? '').length >= PASTE_MIN) pasted.value = true;
}

async function csvFiles() {
  const db = await getSandboxDb();
  return {
    'damage_reports.csv': toCSV(runSQL(db, 'SELECT * FROM damage_reports')),
    'shipments.csv': toCSV(runSQL(db, 'SELECT * FROM shipments')),
  };
}

async function check() {
  if (!review.value || review.value.status !== 'pending') return;
  busy.value = true;
  msg.value = null;
  try {
    let ok = false;
    if (sqlTask.value) {
      const db = await getSandboxDb();
      const mine = runSQL(db, code.value);
      result.value = mine;
      const out = compare(mine, runSQL(db, sqlTask.value.solution));
      ok = out.kind === 'ok';
      if (out.kind === 'columns')
        msg.value = { cls: 'msg-warn', text: 'Veri doğru, sütun adları/sırası farklı. Görevdeki sütun adlarını kullan.' };
      else if (out.kind === 'mismatch') msg.value = { cls: 'msg-bad', text: mismatchMessage(out) };
    } else if (pyEx.value) {
      statusText.value = 'Python başlatılıyor…';
      await ensurePython(csvFiles);
      const r = await checkPython(code.value, checkSpec(pyEx.value, p.tc.pythonExercises)!);
      ok = r.ok && !r.error;
      if (r.error) msg.value = { cls: 'msg-bad', text: r.error };
      else if (!r.ok) msg.value = { cls: 'msg-bad', text: 'Eşleşmedi.', problems: r.problems };
    }
    p.recordReviewCheck(ok, { pasted: pasted.value });
    if (ok) msg.value = { cls: 'msg-ok', text: 'Doğru. Tekrar başarılı; bu görevin kanıtı tazelendi.' };
  } catch (e) {
    msg.value = { cls: 'msg-bad', text: 'Hata: ' + (e as Error).message };
  } finally {
    busy.value = false;
    statusText.value = '';
  }
}

function giveUp() {
  if (
    !window.confirm(
      'Pes edersen bu haftanın tekrarı başarısız sayılır ve çözüm gösterilir. Üst üste 2 başarısızlık kanıtı askıya alır. Devam?',
    )
  )
    return;
  p.giveUpReview();
}

const suspended = computed(() =>
  (['sqlTasks', 'python'] as const).flatMap((kind) =>
    Object.entries(p.tp[kind])
      .filter(([, t]) => t.suspended)
      .map(([id]) => ({
        kind,
        id,
        title: (kind === 'sqlTasks' ? p.tc.sqlTasks : p.tc.pythonExercises).find((x) => x.id === id)?.title ?? id,
        to: kind === 'sqlTasks' ? `/lab/sql/${id}` : `/lab/python/${id}`,
      })),
  ),
);
/** When the first task becomes due, if nothing is due now. */
const nextDue = computed(() => {
  const dates = (['sqlTasks', 'python'] as const)
    .flatMap((k) => Object.values(p.tp[k]))
    .filter((t) => t.evidenceAt && !t.suspended)
    .map((t) => Date.parse(lastVerified(t)!) + REVIEW_MIN_AGE_MS);
  return dates.length ? new Date(Math.min(...dates)) : null;
});
const history = computed(() =>
  Object.entries(p.tp.reviews ?? {})
    .sort(([a], [b]) => b.localeCompare(a))
    .slice(0, 8)
    .map(([week, r]) => ({
      week,
      ...r,
      title: (r.kind === 'sqlTasks' ? p.tc.sqlTasks : p.tc.pythonExercises).find((x) => x.id === r.id)?.title ?? r.id,
    })),
);
</script>

<template>
  <div class="card">
    <h3>Haftalık tekrar</h3>
    <p class="small" style="margin-top: 0">
      Her hafta, kanıtladığın ve en az 7 gün önce doğruladığın SQL/Python görevlerinden biri boş editörde yeniden çözülür. Pes
      etmek veya haftayı geçmeden bitirmek başarısızlıktır; aynı görevde üst üste 2 başarısızlık o görevin kanıtını askıya alır ve
      modül “Tekrar gerekli” olur.
    </p>

    <template v-if="review && item">
      <div class="spread">
        <b>{{ review.week }} · {{ review.kind === 'sqlTasks' ? 'SQL' : 'Python' }}: {{ item.title }}</b>
        <span
          class="status"
          :class="review.status === 'passed' ? 'evidenced' : review.status === 'pending' ? 'in-progress' : 'review-needed'"
        >
          {{ STATUS[review.status] }}
        </span>
      </div>
      <p><b>Görev:</b> {{ item.description }}</p>
      <p v-if="pyEx?.check" class="small">
        Kontrol edilen değişken(ler):
        <code v-for="v in pyEx.check.vars" :key="v.name" style="margin-right: 4px">{{ v.name }}</code>
      </p>
      <template v-if="review.status === 'pending'">
        <label class="sr-only" for="rvcode">Kod</label>
        <textarea
          id="rvcode"
          v-model="code"
          class="sql"
          spellcheck="false"
          autocapitalize="off"
          autocomplete="off"
          autocorrect="off"
          @paste="onPaste"
        ></textarea>
        <div class="toolbar" style="margin-top: 8px">
          <button type="button" class="btn ok" :disabled="busy || !code.trim()" @click="check">Kontrol et</button>
          <button type="button" class="btn sm sec" :disabled="busy" @click="giveUp">Pes et (çözümü göster)</button>
          <span v-if="busy" class="small">{{ statusText || 'Kontrol ediliyor…' }}</span>
        </div>
        <p class="small" style="margin: 0">
          Deneme: {{ review.attempts }} · Taslak saklanmaz; sayfadan çıkarsan yazdığın silinir.
        </p>
      </template>
      <p v-if="msg" :class="msg.cls" role="status">
        <b>{{ msg.text }}</b>
      </p>
      <ul v-if="msg?.problems?.length" class="stack msg-bad" style="padding-left: 18px">
        <li v-for="(pr, i) in msg.problems" :key="i">{{ pr }}</li>
      </ul>
      <ResultTable v-if="sqlTask" :result="result" />
      <template v-if="review.status === 'failed' || review.status === 'missed'">
        <p class="small">Çözüm (tekrar kapandı):</p>
        <pre class="scroll">{{ item.solution }}</pre>
      </template>
    </template>
    <p v-else class="note info">
      Bu hafta tekrar yok: kanıtlı ve en az 7 gün önce doğrulanmış SQL/Python görevi bulunmuyor.
      <template v-if="nextDue"> İlk görev {{ shortDate(nextDue.toISOString()) }} tarihinden sonra tekrara girer.</template>
    </p>
  </div>

  <div v-if="suspended.length" class="card">
    <h3>Kanıtı askıya alınan görevler</h3>
    <p class="small" style="margin-top: 0">Lab'da yeniden çöz (son 24 saatte çözümü görmeden); askı kalkar.</p>
    <ul>
      <li v-for="s in suspended" :key="s.kind + s.id">
        <RouterLink :to="s.to">{{ s.title }}</RouterLink>
      </li>
    </ul>
  </div>

  <div v-if="history.length" class="card">
    <h3>Geçmiş</h3>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th scope="col">Hafta</th>
            <th scope="col">Görev</th>
            <th scope="col">Sonuç</th>
            <th scope="col">Deneme</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="h in history" :key="h.week">
            <td>{{ h.week }}</td>
            <td>{{ h.title }}</td>
            <td>{{ STATUS[h.status] }}</td>
            <td>{{ h.attempts }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

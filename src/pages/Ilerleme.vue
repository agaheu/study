<script setup lang="ts">
import { computed, ref } from 'vue';
import CopyButton from '../components/CopyButton.vue';
import { diagnostics, flashcards, mockQuestions, prompts } from '../lib/content';
import { downloadText } from '../lib/clipboard';
import { shortDate } from '../lib/dates';
import { useProgress } from '../stores/progress';

const p = useProgress();
const msg = ref<{ kind: 'ok' | 'bad'; text: string } | null>(null);
const noteWeek = ref(p.currentWeek);
const noteText = ref('');

const extra = computed(() => ({
  fcKnow: flashcards.filter((f) => p.data.flashcards[f.id]?.state === 'know').length,
  mockSpoken: mockQuestions.filter((q) => p.data.mock[q.id]).length,
  diagSent: diagnostics.filter((d) => p.data.diagnostics[d.moduleId]?.copiedAt).length,
}));

function doExport() {
  const { filename, json } = p.exportData();
  downloadText(filename, json);
  msg.value = { kind: 'ok', text: `${filename} indirildi. Repoda progress/ klasörüne yükle (aşağıdaki adımlar).` };
}

async function onFile(e: Event) {
  const input = e.target as HTMLInputElement;
  const f = input.files?.[0];
  if (!f) return;
  try {
    p.importData(JSON.parse(await f.text()));
    msg.value = {
      kind: 'ok',
      text: `${f.name} içe aktarıldı ve mevcut ilerlemeyle birleştirildi (çakışmada daha yeni updatedAt kazandı).`,
    };
  } catch (err) {
    msg.value = { kind: 'bad', text: `İçe aktarılamadı: ${(err as Error).message}` };
  } finally {
    input.value = '';
  }
}

function doReset() {
  if (!window.confirm('Tüm ilerleme bu tarayıcıdan silinecek. Önce dışa aktarmanı öneririm. Devam edilsin mi?')) return;
  p.resetAll();
  msg.value = { kind: 'ok', text: 'İlerleme sıfırlandı.' };
}

function addNote() {
  if (!noteText.value.trim()) return;
  p.addWeeklyNote(Number(noteWeek.value), noteText.value.trim());
  noteText.value = '';
}

const reviewText = () => `${prompts.progressReview.text}\n\n\`\`\`json\n${p.snapshot()}\`\`\``;
</script>

<template>
  <h2>İlerleme</h2>
  <div class="grid g3">
    <div class="card kpi">
      <b>%{{ p.stats.pct }}</b
      ><span>Genel ilerleme</span>
    </div>
    <div class="card kpi">
      <b>{{ p.stats.programDone }}/{{ p.stats.programTotal }}</b
      ><span>Program maddeleri</span>
    </div>
    <div class="card kpi">
      <b>{{ p.stats.modulesDone }}/{{ p.stats.modulesTotal }}</b
      ><span>Modül bitti · {{ p.stats.modulesEvidenced }} kanıtlı</span>
    </div>
    <div class="card kpi">
      <b>{{ p.stats.sqlPassed }}/{{ p.stats.sqlTotal }}</b
      ><span>SQL görevi geçti</span>
    </div>
    <div class="card kpi">
      <b>{{ p.stats.quizCorrect }}/{{ p.stats.quizTotal }}</b
      ><span>Quiz doğru</span>
    </div>
    <div class="card kpi">
      <b>{{ extra.fcKnow }}/{{ flashcards.length }}</b
      ><span
        >Flashcard “biliyorum” · mock {{ extra.mockSpoken }}/{{ mockQuestions.length }} · teşhis {{ extra.diagSent }}/{{
          diagnostics.length
        }}</span
      >
    </div>
  </div>
  <p class="small">
    Başlangıç: Modül {{ p.startModule }} / Hafta {{ p.startWeek }} · Şu anki hafta: {{ p.currentWeek }} · Son güncelleme:
    {{ shortDate(p.data.updatedAt) }} · Son export: {{ shortDate(p.meta.lastExportAt) }}
  </p>

  <div class="card">
    <h3>Dışa / içe aktar</h3>
    <div class="toolbar">
      <button type="button" class="btn ok" @click="doExport">Dışa aktar (JSON indir)</button>
      <label class="btn sec" tabindex="0" @keydown.enter.prevent="($refs.file as HTMLInputElement).click()">
        İçe aktar
        <input ref="file" type="file" accept="application/json,.json" class="hidden" @change="onFile" />
      </label>
      <CopyButton :text="reviewText" context label="İlerleme raporunu Claude'a gönder (kopyala)" variant="" />
      <button type="button" class="btn bad sm" @click="doReset">Sıfırla</button>
    </div>
    <p v-if="msg" :class="msg.kind === 'ok' ? 'msg-ok' : 'msg-bad'" role="status">{{ msg.text }}</p>
    <p class="small">
      Dosya adı <code>YYYY-MM-DD.json</code> olarak iner. Format: repodaki <code>progress/README.md</code>. İçe aktarma mevcut
      ilerlemeyle birleştirir; aynı kayıt iki tarafta da varsa <code>updatedAt</code> değeri daha yeni olan dosya kazanır
      (geçilmiş SQL görevleri hiçbir zaman silinmez).
    </p>
  </div>

  <div class="card">
    <h3>Repo'ya nasıl commit ederim (telefondan da olur)</h3>
    <ol>
      <li><b>Dışa aktar</b>'a bas; <code>YYYY-MM-DD.json</code> dosyası telefona/bilgisayara iner.</li>
      <li>GitHub'da repoyu aç → <code>progress</code> klasörüne gir → <b>Add file → Upload files</b> → indirilen dosyayı seç.</li>
      <li>
        Commit mesajına “ilerleme YYYY-MM-DD” yaz → <b>Commit changes</b>. Sonra Claude'a repo linkini ver ya da yukarıdaki
        “İlerleme raporunu Claude'a gönder” butonuyla içeriği yapıştır.
      </li>
    </ol>
    <p class="small">Başka cihazda devam etmek için: o cihazda İlerleme → İçe aktar → repodaki son dosyayı seç.</p>
  </div>

  <div class="card">
    <h3>Haftalık notlar</h3>
    <div class="row">
      <label class="small" for="nweek">Hafta</label>
      <input id="nweek" v-model="noteWeek" type="text" inputmode="numeric" style="width: 70px" />
    </div>
    <label class="hidden" for="ntext">Not</label>
    <textarea
      id="ntext"
      v-model="noteText"
      rows="2"
      placeholder="Bu hafta ne yaptım, nerede zorlandım…"
      style="margin-top: 8px"
    ></textarea>
    <button type="button" class="btn sm" style="margin-top: 8px" :disabled="!noteText.trim()" @click="addNote">Notu ekle</button>
    <ul>
      <li v-for="(n, i) in p.data.weeklyNotes" :key="i">
        <b>Hafta {{ n.week }}</b> <span class="small">{{ n.date }}</span> — {{ n.note }}
        <button type="button" class="btn sm sec" :aria-label="`Notu sil: Hafta ${n.week}`" @click="p.removeWeeklyNote(i)">
          Sil
        </button>
      </li>
    </ul>
  </div>
</template>

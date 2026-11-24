<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import CopyButton from '../components/CopyButton.vue';
import EvidencePanel from '../components/EvidencePanel.vue';
import Md from '../components/Md.vue';
import StatusBadge from '../components/StatusBadge.vue';

import { dayLocal } from '../lib/dates';
import { evidenceStatus, moduleStatus } from '../lib/evidence';
import { isHttpsLink } from '../lib/progress-format';
import type { StoredModuleStatus } from '../lib/progress-format';
import { useProgress } from '../stores/progress';

const props = defineProps<{ id: string }>();
const p = useProgress();
const modules = computed(() => p.tc.modules);
const m = computed(() => modules.value.find((x) => x.id === Number(props.id)));
const idx = computed(() => modules.value.findIndex((x) => x.id === m.value?.id));
const prev = computed(() => modules.value[idx.value - 1]);
const next = computed(() => modules.value[idx.value + 1]);
const mp = computed(() => (m.value ? p.tp.modules[m.value.id] : undefined));
const status = computed(() => (m.value ? moduleStatus(m.value, p.tp) : 'not-started'));
const ev = computed(() => (m.value ? evidenceStatus(m.value, p.tp) : null));
const stored = computed<StoredModuleStatus>({
  get: () => mp.value?.status ?? 'not-started',
  set: (v) => m.value && p.setModuleStatus(m.value.id, v),
});

const related = computed(() => {
  const id = m.value?.id;
  const c = p.tc;
  return {
    diag: c.diagnostics.find((d) => d.moduleId === id),
    sql: c.sqlTasks.filter((t) => t.moduleId === id),
    quiz: c.quiz.filter((q) => q.moduleId === id),
    fc: c.flashcards.filter((f) => f.moduleId === id),
    mock: c.mockQuestions.filter((q) => q.moduleId === id),
    py: c.pythonExercises.filter((x) => x.moduleId === id),
    weeks: (c.program?.weeks ?? []).filter((w) => id !== undefined && w.moduleIds.includes(id)),
  };
});

const apDate = ref(dayLocal());
const apNote = ref('');
const apLink = ref('');
watch(
  () => mp.value?.manualApproval,
  (a) => {
    apDate.value = a?.date ?? dayLocal();
    apNote.value = a?.note ?? '';
    apLink.value = a?.link ?? '';
  },
  { immediate: true },
);
const canSave = computed(() => !!apNote.value.trim() && isHttpsLink(apLink.value));
function saveApproval() {
  if (!m.value || !canSave.value) return;
  p.setManualApproval(m.value.id, { date: apDate.value, note: apNote.value.trim(), link: apLink.value });
}
</script>

<template>
  <template v-if="m">
    <p class="small"><RouterLink to="/mufredat">← Müfredat</RouterLink></p>
    <div class="spread">
      <h2 style="margin-bottom: 4px">Modül {{ m.id }}: {{ m.title }}</h2>
      <StatusBadge :status="status" />
    </div>
    <p v-if="m.draft" class="note">Taslak modül: içerik henüz onaylanmadı, doğrulanmamış bilgi içerebilir.</p>
    <p class="small" style="margin-top: 0">
      {{ m.hours }}
      <template v-if="m.prerequisites.length">
        · Ön koşul:
        <RouterLink v-for="pr in m.prerequisites" :key="pr" :to="`/modul/${pr}`">Modül {{ pr }}</RouterLink>
      </template>
    </p>

    <div class="card">
      <p style="margin-top: 0"><b>Hedef:</b> {{ m.goal }}</p>
      <h3 class="h4">Konular</h3>
      <ul>
        <li v-for="(k, i) in m.topics" :key="i">{{ k }}</li>
      </ul>
      <h3 class="h4">Ders notu özeti</h3>
      <Md :src="m.notes" mode="block" />
      <h3 class="h4">Uygulama</h3>
      <ul style="list-style: none; padding: 0">
        <li v-for="(e, i) in m.practice" :key="i">
          <label class="chk">
            <input
              type="checkbox"
              :checked="mp?.practiceDone.includes(i)"
              @change="p.togglePractice(m.id, i, ($event.target as HTMLInputElement).checked)"
            />
            <span>{{ e }}</span>
          </label>
        </li>
      </ul>
      <p><b>"Bitirdim" kriteri:</b> {{ m.doneCriteria }}</p>
      <template v-if="m.sources?.length">
        <h3 class="h4">Kaynaklar</h3>
        <ul class="srcs">
          <li v-for="u in m.sources" :key="u">
            <a :href="u" target="_blank" rel="noopener">{{ u }}</a>
          </li>
        </ul>
      </template>
    </div>

    <div class="card">
      <h3>Durum ve kanıt</h3>
      <div class="row">
        <label for="mstatus" class="small">Benim işaretim:</label>
        <select id="mstatus" v-model="stored" class="auto">
          <option value="not-started">Başlanmadı</option>
          <option value="in-progress">Devam ediyor</option>
          <option value="self-done">Bitirdim (beyan)</option>
        </select>
      </div>
      <EvidencePanel :module="m" />
      <p v-if="status === 'self-done'" class="small">
        Beyanla “bitirdim” işaretli; kanıt olmadan seviye tespitinde bu modül atlanamaz (K2).
      </p>
      <div v-if="ev?.needsManual" class="q">
        <b>Manuel onay</b>
        <p class="small" style="margin: 4px 0 8px">
          Bitirme kriterinin çıktısını repoya koy (notebook, dashboard PDF, dbt projesi…). Linkiyle birlikte Claude'a sun. Claude
          onaylarsa onay cümlesini ve linki buraya kaydet. Link olmadan onay kanıt sayılmaz; haftalık değerlendirmede Claude linki
          açıp 1 kontrol sorusu sorar.
        </p>
        <div class="stack">
          <label class="small" for="apdate">Tarih</label>
          <input id="apdate" v-model="apDate" type="date" style="max-width: 200px" />
          <label class="small" for="aplink">Çıktı linki (https://…, zorunlu)</label>
          <input id="aplink" v-model="apLink" type="text" inputmode="url" placeholder="https://github.com/…/notebook.ipynb" />
          <p v-if="apLink && !isHttpsLink(apLink)" class="small msg-bad" style="margin: 0">Geçerli bir https:// linki gir.</p>
          <label class="small" for="apnote">Claude'un onay cümlesi</label>
          <textarea id="apnote" v-model="apNote" rows="3" placeholder="Örn. “Modül 3 bitirme kriteri karşılandı: …”"></textarea>
          <div class="row">
            <button type="button" class="btn sm ok" :disabled="!canSave" @click="saveApproval">Onayı kaydet</button>
            <button v-if="ev?.manual" type="button" class="btn sm sec" @click="p.setManualApproval(m.id, null)">
              Onayı kaldır
            </button>
            <button
              v-if="ev?.ok && ev.manual"
              type="button"
              class="btn sm sec"
              :title="'Haftalık değerlendirmede Claude linki açıp kontrol sorusunu geçtiysen işaretle'"
              @click="p.markAudited(m.id)"
            >
              Denetimden geçti
            </button>
          </div>
          <p v-if="ev?.manual" class="small" style="margin: 0">
            Denetim: {{ ev.manual.auditedAt ? ev.manual.auditedAt.slice(0, 10) : 'henüz yok' }}. Denetimde zayıf çıkarsa “Onayı
            kaldır”.
          </p>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="spread">
        <h3 style="margin: 0">Claude ile çalış</h3>
        <CopyButton :text="m.claudePrompt" context :module-id="m.id" label="Promptu kopyala" />
      </div>
      <pre>{{ m.claudePrompt }}</pre>
      <p class="small">
        Kopyalanan metnin başına bağlam satırı eklenir: <code>{{ p.contextLine(m.id) }}</code>
      </p>
    </div>

    <div class="card">
      <h3>Bu modülle ilgili</h3>
      <ul>
        <li v-if="related.diag">
          <RouterLink :to="`/lab/teshis/${m.id}`">Teşhis: {{ related.diag.title }}</RouterLink> ({{
            related.diag.questions.length
          }}
          soru)
        </li>
        <li v-for="t in related.sql" :key="t.id">
          <RouterLink :to="`/lab/sql/${t.id}`">SQL: {{ t.title }}</RouterLink>
          <span v-if="p.tp.sqlTasks[t.id]?.evidenceAt" class="msg-ok"> ✓</span>
        </li>
        <li v-if="related.quiz.length">
          <RouterLink :to="{ path: '/lab/quiz', query: { modul: m.id } }">Quiz: {{ related.quiz.length }} soru</RouterLink>
        </li>
        <li v-if="related.fc.length">
          <RouterLink to="/lab/flashcard">Flashcard: {{ related.fc.map((f) => f.term).join(', ') }}</RouterLink>
        </li>
        <li v-if="related.mock.length">
          <RouterLink to="/lab/mock">Mock mülakat: {{ related.mock.length }} soru</RouterLink>
        </li>
        <li v-if="related.py.length">
          <RouterLink to="/lab/python">Python: {{ related.py.map((x) => x.title).join(', ') }}</RouterLink>
        </li>
        <li v-if="related.weeks.length">
          Program:
          <RouterLink
            v-for="w in related.weeks"
            :key="w.n"
            :to="{ path: '/program', hash: `#hafta-${w.n}` }"
            style="margin-right: 6px"
          >
            Hafta {{ w.n }}
          </RouterLink>
        </li>
      </ul>
    </div>

    <div class="spread">
      <RouterLink v-if="prev" :to="`/modul/${prev.id}`" class="btn sm sec">← Modül {{ prev.id }}</RouterLink>
      <span v-else></span>
      <RouterLink v-if="next" :to="`/modul/${next.id}`" class="btn sm sec">Modül {{ next.id }} →</RouterLink>
    </div>
  </template>
  <p v-else>Modül bulunamadı. <RouterLink to="/mufredat">Müfredata dön</RouterLink></p>
</template>

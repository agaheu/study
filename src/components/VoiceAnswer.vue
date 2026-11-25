<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import CopyButton from './CopyButton.vue';
import { prompts } from '../lib/content';
import { shortDate } from '../lib/dates';
import { speechSupported, startDictation, type Dictation } from '../lib/speech';
import { fmtSec, speechHints, speechMetrics } from '../lib/speech-metrics';
import { useProgress } from '../stores/progress';

const props = withDefaults(
  defineProps<{
    /** Progress key: mock question id or `cuma-<week>`. */
    id: string;
    /** Question or topic, sent to Claude with the transcript. */
    topic: string;
    targetSec?: number;
    moduleId?: number;
  }>(),
  { targetSec: 120, moduleId: undefined },
);
const p = useProgress();
const saved = computed(() => p.tp.mock[props.id]);

const MODE_KEY = 'vkm:speech-mode';
const supported = speechSupported();
const readMode = (): 'browser' | 'keyboard' => {
  try {
    const v = localStorage.getItem(MODE_KEY);
    if (v === 'browser' || v === 'keyboard') return v === 'browser' && !supported ? 'keyboard' : v;
  } catch {
    /* ignore */
  }
  return supported ? 'browser' : 'keyboard';
};
const mode = ref<'browser' | 'keyboard'>(readMode());
watch(mode, (v) => {
  try {
    localStorage.setItem(MODE_KEY, v);
  } catch {
    /* ignore */
  }
});

const text = ref(saved.value?.transcript ?? '');
const interim = ref('');
const elapsed = ref(saved.value?.durationSec ?? 0);
const running = ref(false);
const error = ref('');
let timer: ReturnType<typeof setInterval> | null = null;
let dictation: Dictation | null = null;
let base = '';

function start() {
  error.value = '';
  base = text.value.trim();
  elapsed.value = 0;
  const t0 = Date.now();
  timer = setInterval(() => (elapsed.value = (Date.now() - t0) / 1000), 250);
  running.value = true;
  if (mode.value === 'browser') {
    dictation = startDictation(
      (finalText, inter) => {
        text.value = [base, finalText].filter(Boolean).join(' ');
        interim.value = inter;
      },
      (msg) => {
        error.value = msg + ' Klavye dikte moduna geçebilirsin.';
        stop();
      },
    );
  } else {
    document.getElementById(`va-${props.id}`)?.focus();
  }
}
function stop() {
  dictation?.stop();
  dictation = null;
  if (timer) clearInterval(timer);
  timer = null;
  running.value = false;
  interim.value = '';
}
onBeforeUnmount(stop);

const metrics = computed(() => speechMetrics(text.value, elapsed.value));
const hints = computed(() => speechHints(metrics.value, props.targetSec));
const dirty = computed(() => text.value.trim() !== (saved.value?.transcript ?? ''));

function save() {
  if (!text.value.trim()) return;
  p.saveMockAnswer(props.id, text.value, elapsed.value);
}

const m = computed(() => metrics.value);
const reviewText = () =>
  `${prompts.spokenReview.text}\n\nSoru/konu: ${props.topic}\n` +
  `Süre: ${fmtSec(m.value.durationSec)} (hedef ${fmtSec(props.targetSec)}) · ${m.value.words} kelime` +
  `${m.value.wpm ? ` · ${m.value.wpm} kelime/dk` : ''} · adım işareti ${m.value.steps} · sayı/metrik ${m.value.numbers} · dolgu ${m.value.fillers}\n\n` +
  `Transkript:\n${text.value.trim()}`;

const sStructure = ref(saved.value?.score?.structure ?? 0);
const sSpecific = ref(saved.value?.score?.specificity ?? 0);
const sNote = ref(saved.value?.score?.note ?? '');
watch(
  () => saved.value?.score,
  (s) => {
    sStructure.value = s?.structure ?? 0;
    sSpecific.value = s?.specificity ?? 0;
    sNote.value = s?.note ?? '';
  },
);
function saveScore() {
  if (!sStructure.value || !sSpecific.value) return;
  p.setMockScore(props.id, { structure: sStructure.value, specificity: sSpecific.value, note: sNote.value.trim() });
}
</script>

<template>
  <div class="stack">
    <div class="row" role="group" aria-label="Yazıya dökme yöntemi">
      <span class="small">Yazıya dökme:</span>
      <button
        type="button"
        class="btn sm"
        :class="{ sec: mode !== 'browser' }"
        :disabled="!supported || running"
        :aria-pressed="mode === 'browser'"
        @click="mode = 'browser'"
      >
        Site dinlesin
      </button>
      <button
        type="button"
        class="btn sm"
        :class="{ sec: mode !== 'keyboard' }"
        :disabled="running"
        :aria-pressed="mode === 'keyboard'"
        @click="mode = 'keyboard'"
      >
        Klavye dikte
      </button>
    </div>
    <p class="small" style="margin: 0">
      <template v-if="mode === 'browser'">
        İngilizce konuş; metin kutuya yazılır. Ses, tarayıcının servisinde yazıya çevrilir (bilgisayar ve Android'de Chrome:
        Google; Safari ve iPhone'daki tarayıcılar: Apple).
      </template>
      <template v-else>
        “Başla”ya bas, sonra telefon klavyesindeki mikrofon tuşuyla İngilizce dikte et. Klavye dili İngilizce olmalı.
      </template>
      <template v-if="!supported"> Bu tarayıcı site içi ses tanımayı desteklemiyor.</template>
    </p>
    <div class="row">
      <button v-if="!running" type="button" class="btn sm" @click="start">Başla</button>
      <button v-else type="button" class="btn sm bad" @click="stop">Bitir</button>
      <span :class="elapsed > targetSec ? 'msg-bad' : 'small'" aria-live="off">
        {{ fmtSec(elapsed) }} / {{ fmtSec(targetSec) }}
      </span>
      <span v-if="running && mode === 'browser'" class="small">dinleniyor…</span>
    </div>
    <p v-if="error" class="msg-bad" role="status" style="margin: 0">{{ error }}</p>
    <label class="sr-only" :for="`va-${id}`">Cevabın (transkript)</label>
    <textarea
      :id="`va-${id}`"
      v-model="text"
      lang="en"
      rows="5"
      placeholder="Cevabın burada yazıya dökülür; düzeltebilirsin."
    ></textarea>
    <p v-if="interim" class="small" style="margin: 0">… {{ interim }}</p>
    <div class="note info" style="margin: 0">
      <b>Ön kontrol</b> (kaba sayım, puan değil): {{ m.words }} kelime{{ m.wpm ? ` · ${m.wpm} kelime/dk` : '' }} · adım işareti
      {{ m.steps }} · sayı/metrik {{ m.numbers }} · dolgu {{ m.fillers }}
      <ul style="margin: 4px 0 0">
        <li v-for="(h, i) in hints" :key="i">{{ h }}</li>
      </ul>
    </div>
    <div class="row">
      <button type="button" class="btn sm ok" :disabled="!text.trim() || running || !dirty" @click="save">Kaydet</button>
      <CopyButton :text="reviewText" context :module-id="moduleId" label="Claude'a gönder (kopyala)" />
      <span v-if="saved?.transcript" class="small"
        >Kaydedildi: {{ shortDate(saved.spokenAt) }}{{ dirty ? ' · değişiklik kaydedilmedi' : '' }}</span
      >
    </div>
    <div v-if="saved?.transcript" class="q" style="margin: 0">
      <b>Claude'un puanı</b>
      <p class="small" style="margin: 4px 0">Claude'un son satırındaki “Yapı X/5 · Spesifiklik Y/5” değerlerini gir.</p>
      <div class="row">
        <label class="small" :for="`ss-${id}`">Yapı</label>
        <select :id="`ss-${id}`" v-model.number="sStructure" class="auto">
          <option :value="0">–</option>
          <option v-for="n in 5" :key="n" :value="n">{{ n }}/5</option>
        </select>
        <label class="small" :for="`sp-${id}`">Spesifiklik</label>
        <select :id="`sp-${id}`" v-model.number="sSpecific" class="auto">
          <option :value="0">–</option>
          <option v-for="n in 5" :key="n" :value="n">{{ n }}/5</option>
        </select>
      </div>
      <label class="sr-only" :for="`sn-${id}`">Claude'un notu</label>
      <input
        :id="`sn-${id}`"
        v-model="sNote"
        type="text"
        maxlength="300"
        placeholder="Claude'un ana eleştirisi (1 satır)"
        style="margin-top: 6px"
      />
      <div class="row" style="margin-top: 6px">
        <button type="button" class="btn sm" :disabled="!sStructure || !sSpecific" @click="saveScore">Puanı kaydet</button>
        <span v-if="saved.score" class="small">
          Kayıtlı: Yapı {{ saved.score.structure }}/5 · Spesifiklik {{ saved.score.specificity }}/5 ({{
            shortDate(saved.score.at)
          }})
        </span>
      </div>
    </div>
  </div>
</template>

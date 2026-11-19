<script setup lang="ts">
import { reactive, ref } from 'vue';
import Md from '../components/Md.vue';
import { site } from '../lib/content';
import { useProgress } from '../stores/progress';

const p = useProgress();
const flashcards = p.tc.flashcards;
const flipped = reactive<Record<string, boolean>>({});
// Simple spaced repetition: "tekrar" first, then unseen, then "biliyorum". Order is fixed until "Yeniden sırala".
const rank = (id: string) =>
  ({ again: 0, undefined: 1, know: 2 })[String(p.tp.flashcards[id]?.state) as 'again' | 'know' | 'undefined'];
const sortCards = () =>
  flashcards
    .map((f, i) => ({ f, i }))
    .sort((a, b) => rank(a.f.id) - rank(b.f.id) || a.i - b.i)
    .map((x) => x.f);
const order = ref(sortCards());
const counts = () => ({
  know: flashcards.filter((f) => p.tp.flashcards[f.id]?.state === 'know').length,
  again: flashcards.filter((f) => p.tp.flashcards[f.id]?.state === 'again').length,
});
</script>

<template>
  <div class="card">
    <h3>Flashcard</h3>
    <p class="small"><Md :src="site.intros.labFlashcard" /></p>
    <div class="toolbar">
      <span class="small">Biliyorum: {{ counts().know }} · Tekrar: {{ counts().again }} · Toplam: {{ flashcards.length }}</span>
      <button type="button" class="btn sm sec" @click="order = sortCards()">Yeniden sırala (tekrarlar öne)</button>
    </div>
    <div class="grid g3">
      <div v-for="f in order" :key="f.id" class="fcwrap">
        <button
          type="button"
          class="fc"
          :class="{ f: flipped[f.id] }"
          :aria-label="flipped[f.id] ? `${f.term}: ${f.definition}` : `${f.term} — çevirmek için dokun`"
          @click="flipped[f.id] = !flipped[f.id]"
        >
          <div class="in">
            <div class="s" :aria-hidden="!!flipped[f.id]">
              <b>{{ f.term }}</b>
            </div>
            <div class="s b" :aria-hidden="!flipped[f.id]">{{ f.definition }}</div>
          </div>
        </button>
        <div class="actions">
          <button
            type="button"
            class="btn sm"
            :class="p.tp.flashcards[f.id]?.state === 'know' ? 'ok' : 'sec'"
            :aria-pressed="p.tp.flashcards[f.id]?.state === 'know'"
            @click="p.setFlashcard(f.id, 'know')"
          >
            Biliyorum
          </button>
          <button
            type="button"
            class="btn sm"
            :class="p.tp.flashcards[f.id]?.state === 'again' ? 'bad' : 'sec'"
            :aria-pressed="p.tp.flashcards[f.id]?.state === 'again'"
            @click="p.setFlashcard(f.id, 'again')"
          >
            Tekrar
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

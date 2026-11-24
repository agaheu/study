<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute } from 'vue-router';

import { useProgress } from '../stores/progress';

const p = useProgress();
const quiz = p.tc.quiz;
const moduleById = (id: number) => p.tc.modules.find((m) => m.id === id);
const route = useRoute();
const categories = [...new Set(quiz.map((q) => q.category))];
const cat = ref('');
const mod = computed(() => (route.query.modul !== undefined ? Number(route.query.modul) : null));
const list = computed(() =>
  quiz.filter((q) => (!cat.value || q.category === cat.value) && (mod.value === null || q.moduleId === mod.value)),
);
const answered = computed(() => quiz.filter((q) => p.tp.quiz[q.id]));
const correct = computed(() => answered.value.filter((q) => p.tp.quiz[q.id].correct).length);

function optClass(qid: string, j: number, answerIndex: number) {
  const a = p.tp.quiz[qid];
  if (!a) return '';
  return j === answerIndex ? 'right' : a.answer === j ? 'wrong' : '';
}
function reset() {
  const filtered = !!cat.value || mod.value !== null;
  if (!window.confirm(filtered ? 'Görünen soruların cevapları silinsin mi?' : 'Tüm quiz cevapları silinsin mi?')) return;
  p.resetQuiz(filtered ? list.value.map((q) => q.id) : undefined);
}
</script>

<template>
  <div class="card">
    <h3>
      Quiz <span class="pill">{{ correct }} / {{ answered.length }} doğru ({{ quiz.length }} soru)</span>
    </h3>
    <div class="toolbar">
      <label class="sr-only" for="qcat">Kategori</label>
      <select id="qcat" v-model="cat" class="auto">
        <option value="">Tüm konular</option>
        <option v-for="c in categories" :key="c">{{ c }}</option>
      </select>
      <RouterLink v-if="mod !== null" to="/lab/quiz" class="btn sm sec">Modül {{ mod }} filtresini kaldır</RouterLink>
      <button type="button" class="btn sm sec" @click="reset">Sıfırla</button>
    </div>
    <p v-if="mod !== null" class="small">Modül {{ mod }}: {{ moduleById(mod)?.title }} — {{ list.length }} soru</p>
    <div v-for="q in list" :key="q.id" class="q">
      <span class="tag">{{ q.category }}</span>
      <b :id="`qq-${q.id}`">{{ q.question }}</b>
      <div role="group" :aria-labelledby="`qq-${q.id}`">
        <button
          v-for="(o, j) in q.options"
          :key="j"
          type="button"
          class="opt"
          :class="optClass(q.id, j, q.answerIndex)"
          :disabled="!!p.tp.quiz[q.id]"
          :aria-pressed="p.tp.quiz[q.id]?.answer === j"
          @click="p.answerQuiz(q.id, j)"
        >
          {{ o }}
        </button>
      </div>
      <div v-if="p.tp.quiz[q.id]" class="exp" role="status">
        <b :class="p.tp.quiz[q.id].correct ? 'msg-ok' : 'msg-bad'">{{ p.tp.quiz[q.id].correct ? 'Doğru.' : 'Yanlış.' }}</b>
        <b> Açıklama:</b> {{ q.explanation }}
      </div>
    </div>
  </div>
</template>

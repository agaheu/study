<script setup lang="ts">
import { reactive } from 'vue';
import Md from '../components/Md.vue';
import { site } from '../lib/content';
import { shortDate } from '../lib/dates';
import { useProgress } from '../stores/progress';

const p = useProgress();
const mockQuestions = p.tc.mockQuestions;
const notes = reactive<Record<string, string>>(Object.fromEntries(mockQuestions.map((q) => [q.id, p.tp.mock[q.id]?.note ?? ''])));
function toggle(id: string, on: boolean) {
  p.setMock(id, on ? (notes[id] ?? '') : null);
}
function saveNote(id: string) {
  if (p.tp.mock[id]) p.setMock(id, notes[id] ?? '');
}
</script>

<template>
  <div class="card">
    <h3>Mock mülakat</h3>
    <p class="small"><Md :src="site.intros.labMock" /></p>
    <p class="small">
      Sesli anlatım yapıldı: {{ mockQuestions.filter((q) => p.tp.mock[q.id]).length }}/{{ mockQuestions.length }}
    </p>
    <div v-for="m in mockQuestions" :key="m.id" class="q">
      <p style="margin: 0 0 6px">
        <span class="tag">{{ m.role }}</span> <b lang="en">{{ m.question }}</b>
      </p>
      <details>
        <summary>Cevap iskeleti</summary>
        <p lang="en"><b>Cevap iskeleti:</b> {{ m.answerSkeleton }}</p>
      </details>
      <label class="chk">
        <input type="checkbox" :checked="!!p.tp.mock[m.id]" @change="toggle(m.id, ($event.target as HTMLInputElement).checked)" />
        <span>
          Sesli anlatım yaptım
          <span v-if="p.tp.mock[m.id]" class="small">({{ shortDate(p.tp.mock[m.id].spokenAt) }})</span>
        </span>
      </label>
      <label class="hidden" :for="`mn-${m.id}`">Öz not</label>
      <input
        :id="`mn-${m.id}`"
        v-model="notes[m.id]"
        type="text"
        maxlength="200"
        placeholder="1 satır öz not (ör. adım 3'ü unuttum, süre 2:40)"
        @change="saveNote(m.id)"
      />
    </div>
  </div>
</template>

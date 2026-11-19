<script setup lang="ts">
import Md from '../components/Md.vue';
import { computed } from 'vue';
import { site } from '../lib/content';
import { useProgress } from '../stores/progress';

const p = useProgress();
const key = (n: number, i: number) => `${n}-${i}`;
const program = computed(() => p.tc.program);
const moduleTitle = (id: number) => p.tc.modules.find((m) => m.id === id)?.title;
</script>

<template>
  <p v-if="!program" class="note">Bu yolda henüz haftalık program yok.</p>
  <template v-else>
    <h2>{{ program.weeks.length }} haftalık program (sıfırdan)</h2>
    <p class="small"><Md :src="site.intros.program" /></p>
    <div class="note info">
      <template v-if="p.placed">
        Seviye tespitine göre başlangıç: <b>Hafta {{ p.placed.startWeek }}</b> (Modül {{ p.placed.start }}). Önceki haftalar
        yalnızca kanıt testi geçildiyse atlanır.
      </template>
      <template v-else>Seviye tespiti yapılmadı; program Hafta 1'den başlar.</template>
    </div>

    <div class="card">
      <h3>Haftalık sabit rutin</h3>
      <ul>
        <li v-for="(r, i) in program.routines" :key="i"><Md :src="r" /></li>
      </ul>
    </div>

    <div class="card">
      <div
        v-for="w in program.weeks"
        :id="`hafta-${w.n}`"
        :key="w.n"
        class="wk"
        :class="{ dim: w.n < p.startWeek, start: w.n === p.startWeek && !!p.placed }"
      >
        <div class="n">Hafta {{ w.n }}</div>
        <div>
          <b>{{ w.title }}</b>
          <span v-if="w.n === p.currentWeek" class="tag prog" style="margin-left: 6px">şu an</span>
          <ul>
            <li v-for="(it, i) in w.items" :key="i">
              <label class="chk">
                <input
                  type="checkbox"
                  :checked="!!p.tp.program[key(w.n, i)]"
                  @change="p.toggleProgram(key(w.n, i), ($event.target as HTMLInputElement).checked)"
                />
                <span>{{ it }}</span>
              </label>
            </li>
          </ul>
          <p class="small" style="margin: 4px 0 0">
            <span>Her gün 20 dk SQL · <RouterLink to="/lab/mock">Cuma sesli anlatım</RouterLink></span>
            <template v-if="w.moduleIds.length">
              ·
              <RouterLink v-for="id in w.moduleIds" :key="id" :to="`/modul/${id}`" style="margin-right: 6px">
                Modül {{ id }}: {{ moduleTitle(id) }}
              </RouterLink>
            </template>
          </p>
        </div>
      </div>
    </div>
  </template>
</template>

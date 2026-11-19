<script setup lang="ts">
import { site, tracks } from './lib/content';
import { useRoute } from 'vue-router';
import { useProgress } from './stores/progress';

const p = useProgress();
const route = useRoute();
const active = (to: string) =>
  to === '/' ? route.path === '/' : route.path.startsWith(to) || (to === '/mufredat' && route.path.startsWith('/modul'));
const tabs = [
  { to: '/', label: 'Özet' },
  { to: '/piyasa', label: 'Piyasa' },
  { to: '/kurslar', label: 'Kurslar' },
  { to: '/seviye', label: 'Seviye Tespiti' },
  { to: '/mufredat', label: 'Müfredat' },
  { to: '/lab', label: 'Lab' },
  { to: '/program', label: 'Program' },
  { to: '/ilerleme', label: 'İlerleme' },
  { to: '/kaynaklar', label: 'Kaynaklar' },
];
</script>

<template>
  <a class="skip" href="#main">İçeriğe geç</a>
  <header class="top">
    <h1>{{ site.title }}</h1>
    <p class="subtitle" :class="{ 'hide-sm': route.path !== '/' }">{{ site.subtitle }}</p>
    <p v-if="tracks.length > 1" class="ptext track">Yol: {{ p.tc.meta.title }}</p>
    <div
      class="progress"
      role="progressbar"
      aria-label="Kanıtlı ilerleme"
      :aria-valuenow="p.stats.pct"
      aria-valuemin="0"
      aria-valuemax="100"
    >
      <i :style="{ width: p.stats.pct + '%' }"></i>
    </div>
    <p class="ptext">
      <b>Kanıtlı ilerleme: %{{ p.stats.pct }}</b> · Kanıtlı modül {{ p.stats.modulesEvidenced }}/{{ p.stats.modulesTotal }} · SQL
      kanıt {{ p.stats.sqlEvidenced }}/{{ p.stats.sqlTotal }}
    </p>
    <p class="ptext activity">
      Aktivite (beyan, %'ye girmez): program {{ p.stats.programDone }}/{{ p.stats.programTotal }} · "bitirdim"
      {{ p.stats.selfDone }} · quiz doğru {{ p.stats.quizCorrect }}/{{ p.stats.quizTotal }}
    </p>
  </header>
  <nav class="tabs" aria-label="Ana menü">
    <RouterLink
      v-for="t in tabs"
      :key="t.to"
      :to="t.to"
      :class="{ 'router-link-active': active(t.to) }"
      :aria-current="active(t.to) ? 'page' : undefined"
      >{{ t.label }}</RouterLink
    >
  </nav>
  <main id="main" tabindex="-1">
    <RouterView />
  </main>
  <footer>{{ site.footer }}</footer>
</template>

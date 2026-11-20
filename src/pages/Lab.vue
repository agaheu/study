<script setup lang="ts">
import { onMounted } from 'vue';
import { useProgress } from '../stores/progress';

const p = useProgress();
onMounted(() => p.ensureWeeklyReview());
const links = [
  { to: '/lab/teshis', label: 'Teşhis' },
  { to: '/lab/sql', label: 'SQL Sandbox' },
  { to: '/lab/quiz', label: 'Quiz' },
  { to: '/lab/flashcard', label: 'Flashcard' },
  { to: '/lab/mock', label: 'Mock Mülakat' },
  { to: '/lab/python', label: 'Python Alıştırmaları' },
  { to: '/lab/tekrar', label: 'Haftalık Tekrar' },
  { to: '/lab/promptlar', label: 'Claude ile Çalış' },
];
</script>

<template>
  <h2>İnteraktif Lab</h2>
  <nav class="subnav" aria-label="Lab bölümleri">
    <RouterLink v-for="l in links" :key="l.to" :to="l.to">{{ l.label }}</RouterLink>
  </nav>
  <p v-if="p.currentReview?.status === 'pending' && $route.path !== '/lab/tekrar'" class="note info">
    Bu haftanın tekrarı bekliyor. <RouterLink to="/lab/tekrar">Haftalık tekrara git →</RouterLink>
  </p>
  <RouterView />
</template>

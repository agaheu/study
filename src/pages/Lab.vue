<script setup lang="ts">
const links = [
  { to: '/lab/teshis', label: 'Teşhis' },
  { to: '/lab/sql', label: 'SQL Sandbox' },
  { to: '/lab/quiz', label: 'Quiz' },
  { to: '/lab/flashcard', label: 'Flashcard' },
  { to: '/lab/mock', label: 'Mock Mülakat' },
  { to: '/lab/python', label: 'Python Alıştırmaları' },
  { to: '/lab/promptlar', label: 'Claude ile Çalış' },
];
</script>

<template>
  <h2>İnteraktif Lab</h2>
  <nav class="subnav" aria-label="Lab bölümleri">
    <RouterLink v-for="l in links" :key="l.to" :to="l.to">{{ l.label }}</RouterLink>
  </nav>
  <RouterView />
</template>

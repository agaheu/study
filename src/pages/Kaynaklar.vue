<script setup lang="ts">
import Md from '../components/Md.vue';
import { site, sources } from '../lib/content';

const groups = [...new Set(sources.map((s) => s.category))].map((category) => ({
  category,
  items: sources.filter((s) => s.category === category),
}));
</script>

<template>
  <h2>Kaynaklar</h2>
  <div v-for="g in groups" :key="g.category" class="card">
    <h3>{{ g.category }}</h3>
    <ul class="srcs">
      <li v-for="s in g.items" :key="s.url">
        <a :href="s.url" target="_blank" rel="noopener">{{ s.title }}</a>
        <span v-if="s.note" class="small"> — {{ s.note }}</span>
      </li>
    </ul>
  </div>
  <div class="note"><Md :src="site.intros.kaynaklar" /></div>
</template>

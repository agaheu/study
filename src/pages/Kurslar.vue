<script setup lang="ts">
import { computed, ref } from 'vue';
import Md from '../components/Md.vue';
import { courses, site } from '../lib/content';
import type { Pricing } from '../types';

const PRICING_LABEL: Record<Pricing, string> = {
  free: 'Ücretsiz',
  partial: 'İçerik ücretsiz · sertifika/üst katman ücretli',
  paid: 'Ücretli',
};
const ORDER: Record<Pricing, number> = { free: 0, partial: 1, paid: 2 };
const filters: { key: Pricing | 'all'; label: string }[] = [
  { key: 'all', label: 'Hepsi' },
  { key: 'free', label: 'Ücretsiz' },
  { key: 'partial', label: 'İçerik ücretsiz, sertifika ücretli' },
  { key: 'paid', label: 'Ücretli' },
];
const topics = [...new Set(courses.map((c) => c.topic))];
const pricing = ref<Pricing | 'all'>('all');
const topic = ref('');
const list = computed(() =>
  courses
    .filter((c) => (pricing.value === 'all' || c.pricing === pricing.value) && (!topic.value || c.topic === topic.value))
    .sort((a, b) => ORDER[a.pricing] - ORDER[b.pricing]),
);
</script>

<template>
  <h2>Kurslar ve kaynaklar</h2>
  <div class="toolbar" role="group" aria-label="Ücret filtresi">
    <span class="small">Filtre:</span>
    <button
      v-for="f in filters"
      :key="f.key"
      type="button"
      class="btn sm"
      :class="{ sec: pricing !== f.key }"
      :aria-pressed="pricing === f.key"
      @click="pricing = f.key"
    >
      {{ f.label }}
    </button>
    <label class="sr-only" for="topic">Konu</label>
    <select id="topic" v-model="topic" class="auto" aria-label="Konu filtresi">
      <option value="">Tüm konular</option>
      <option v-for="t in topics" :key="t">{{ t }}</option>
    </select>
  </div>
  <div class="note ok"><Md :src="site.intros.kurslar" /></div>
  <p class="small">{{ list.length }} kaynak</p>
  <div v-for="c in list" :key="c.id" class="card">
    <span class="tag" :class="c.pricing">{{ PRICING_LABEL[c.pricing] }}</span>
    <span class="tag">{{ c.topic }}</span>
    <span v-if="!c.verified" class="tag unverified" :title="c.verifyNote">doğrulanmadı</span>
    <b>{{ c.name }}</b> <span class="small">— {{ c.provider }}</span>
    <p style="margin: 6px 0 8px">{{ c.description }}</p>
    <a :href="c.url" target="_blank" rel="noopener">{{ c.url }}</a>
  </div>
  <p v-if="!list.length" class="small">Bu filtrede kaynak yok.</p>
</template>

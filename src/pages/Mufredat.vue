<script setup lang="ts">
import EvidencePanel from '../components/EvidencePanel.vue';
import Md from '../components/Md.vue';
import StatusBadge from '../components/StatusBadge.vue';
import TrackPicker from '../components/TrackPicker.vue';
import { site } from '../lib/content';
import { moduleStatus } from '../lib/evidence';
import { useProgress } from '../stores/progress';

const p = useProgress();
const scrollTo = () => document.getElementById('yollar')?.scrollIntoView({ behavior: 'smooth' });
</script>

<template>
  <h2>Eğitim içeriği — {{ p.tc.meta.title }}</h2>
  <p class="small"><Md :src="site.intros.mufredat" /></p>
  <p class="small"><a href="#yollar" @click.prevent="scrollTo">Öğrenme yolları (Data Engineer dahil) ↓</a></p>
  <p class="small">{{ p.tc.modules.length }} modül ({{ p.tc.modules[0]?.id }}-{{ p.tc.modules[p.tc.modules.length - 1]?.id }})</p>
  <div class="modlist">
    <RouterLink v-for="m in p.tc.modules" :key="m.id" :to="`/modul/${m.id}`" class="card modrow">
      <div class="spread">
        <div>
          <b>Modül {{ m.id }}: {{ m.title }}</b> <span class="pill">{{ m.hours }}</span>
          <span v-if="p.tc.assessment" class="pill">Hafta {{ p.tc.assessment.moduleStartWeek[m.id] }}</span>
          <span v-if="m.draft" class="pill">taslak</span>
        </div>
        <StatusBadge :status="moduleStatus(m, p.tp)" />
      </div>
      <p class="small" style="margin: 6px 0 0">{{ m.goal }}</p>
      <EvidencePanel :module="m" compact />
    </RouterLink>
  </div>
  <TrackPicker id="yollar" />
</template>

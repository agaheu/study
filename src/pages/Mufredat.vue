<script setup lang="ts">
import EvidencePanel from '../components/EvidencePanel.vue';
import Md from '../components/Md.vue';
import StatusBadge from '../components/StatusBadge.vue';
import { assessment, modules, site } from '../lib/content';
import { moduleStatus } from '../lib/evidence';
import { useProgress } from '../stores/progress';

const p = useProgress();
</script>

<template>
  <h2>Eğitim içeriği — {{ modules.length }} modül ({{ modules[0].id }}-{{ modules[modules.length - 1].id }})</h2>
  <p class="small"><Md :src="site.intros.mufredat" /></p>
  <div class="modlist">
    <RouterLink v-for="m in modules" :key="m.id" :to="`/modul/${m.id}`" class="card modrow">
      <div class="spread">
        <div>
          <b>Modül {{ m.id }}: {{ m.title }}</b> <span class="pill">{{ m.hours }}</span>
          <span class="pill">Hafta {{ assessment.moduleStartWeek[m.id] }}</span>
        </div>
        <StatusBadge :status="moduleStatus(m, p.data)" />
      </div>
      <p class="small" style="margin: 6px 0 0">{{ m.goal }}</p>
      <EvidencePanel :module="m" compact />
    </RouterLink>
  </div>
</template>

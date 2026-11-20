<script setup lang="ts">
import CopyButton from './CopyButton.vue';
import { getTrack, tracks } from '../lib/content';
import { evidenceStatus } from '../lib/evidence';
import { useProgress } from '../stores/progress';
import type { TrackMeta } from '../types';

const p = useProgress();
const unlockRows = (m: TrackMeta) => {
  if (!m.unlock) return [];
  const target = getTrack(m.unlock.track);
  const tp = p.progressOf(m.unlock.track);
  return m.unlock.evidencedModules.map((id) => {
    const mod = target.modules.find((x) => x.id === id);
    return { id, title: mod?.title ?? '', ok: !!mod && evidenceStatus(mod, tp).ok };
  });
};
</script>

<template>
  <div class="card">
    <h3>Öğrenme yolları</h3>
    <div v-for="t in tracks" :key="t.meta.id" class="q">
      <div class="spread">
        <b>{{ t.meta.title }}</b>
        <span v-if="t.meta.id === p.activeTrack" class="status evidenced">Aktif yol</span>
        <span v-else-if="!p.trackUnlocked(t.meta)" class="status">Kilitli</span>
        <span v-else-if="t.meta.status === 'draft'" class="status in-progress">Taslak</span>
      </div>
      <p class="small" style="margin: 4px 0">{{ t.meta.description }}</p>
      <p class="small" style="margin: 4px 0">
        {{ t.modules.length }} modül{{ t.meta.status === 'draft' ? ' · taslak içerik' : '' }}
      </p>
      <template v-if="t.meta.unlock">
        <p class="small" style="margin: 6px 0 2px">
          <b>Açılma koşulu</b> ({{ getTrack(t.meta.unlock.track).meta.title }} yolunda kanıtlı):
        </p>
        <ul class="small" style="margin: 0">
          <li v-for="r in unlockRows(t.meta)" :key="r.id">
            <span :class="r.ok ? 'msg-ok' : ''">{{ r.ok ? '✓' : '○' }}</span> Modül {{ r.id }}: {{ r.title }}
          </li>
        </ul>
      </template>
      <div class="row" style="margin-top: 8px">
        <button
          v-if="t.meta.id !== p.activeTrack"
          type="button"
          class="btn sm"
          :disabled="!p.canActivate(t.meta)"
          @click="p.setActiveTrack(t.meta.id)"
        >
          Bu yola geç
        </button>
        <CopyButton v-if="t.meta.authoringPrompt" :text="t.meta.authoringPrompt" label="İçerik üretim promptunu kopyala" />
      </div>
      <details v-if="t.meta.id !== p.activeTrack && t.modules.length" style="margin-top: 8px">
        <summary>Modülleri önizle ({{ t.modules.length }}{{ t.modules.some((m) => m.draft) ? ', taslak' : '' }})</summary>
        <ol start="0" class="small" style="margin: 6px 0 0">
          <li v-for="m in t.modules" :key="m.id">
            <b>{{ m.title }}</b> <span class="pill">{{ m.hours }}</span>
            <div>{{ m.goal }}</div>
          </li>
        </ol>
        <p v-if="t.program" class="small" style="margin: 6px 0 0">Program: {{ t.program.weeks.length }} hafta.</p>
      </details>
      <p v-if="t.meta.id !== p.activeTrack && !t.modules.length" class="small" style="margin: 6px 0 0">
        Henüz modül yok; içerik Claude ile taslak olarak üretilip onaylandıktan sonra eklenecek.
      </p>
    </div>
  </div>
</template>

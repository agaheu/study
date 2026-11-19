<script setup lang="ts">
import { computed } from 'vue';
import { evidenceStatus, PART_LABEL, type EvidencePartStatus } from '../lib/evidence';
import { useProgress } from '../stores/progress';
import type { Module } from '../types';

const props = withDefaults(defineProps<{ module: Module; compact?: boolean }>(), { compact: false });
const p = useProgress();
const ev = computed(() => evidenceStatus(props.module, p.tp));
const autoParts = computed(() => ev.value.parts.filter((x) => x.kind !== 'manual'));

function label(part: EvidencePartStatus, id: string) {
  if (part.kind === 'sql-tasks') return p.tc.sqlTasks.find((t) => t.id === id)?.title ?? id;
  if (part.kind === 'python') return p.tc.pythonExercises.find((t) => t.id === id)?.title ?? id;
  return p.tc.quiz.find((q) => q.id === id)?.question ?? id;
}
function link(part: EvidencePartStatus, id: string) {
  return part.kind === 'sql-tasks' ? `/lab/sql/${id}` : part.kind === 'python' ? `/lab/python/${id}` : null;
}
function viewedNotEvidence(part: EvidencePartStatus, id: string) {
  const map = part.kind === 'sql-tasks' ? p.tp.sqlTasks : part.kind === 'python' ? p.tp.python : null;
  return !!map?.[id]?.passedAt && !map[id].evidenceAt;
}
</script>

<template>
  <div class="note" :class="ev.ok ? 'ok' : 'info'">
    <div v-for="(part, i) in autoParts" :key="i" :style="i ? 'margin-top: 6px' : ''">
      <b>Kanıt: {{ part.passed.length }}/{{ part.required.length }} {{ PART_LABEL[part.kind] }}</b>
      <ul v-if="!compact" class="stack" style="margin: 6px 0 0; list-style: none; padding: 0">
        <li v-for="id in part.required" :key="id">
          <span :class="part.passed.includes(id) ? 'msg-ok' : 'small'">{{ part.passed.includes(id) ? '✓' : '○' }}</span>
          <RouterLink v-if="link(part, id)" :to="link(part, id)!">{{ label(part, id) }}</RouterLink>
          <span v-else>{{ label(part, id) }}</span>
          <span v-if="viewedNotEvidence(part, id)" class="small"> — çözüm görüldü, yeniden çözülmeli</span>
        </li>
      </ul>
    </div>
    <div v-if="ev.needsManual" :style="autoParts.length ? 'margin-top: 6px' : ''">
      <template v-if="ev.manual && !ev.manualMissingLink">
        <b>{{ autoParts.length ? 've ' : '' }}Kanıt: manuel onay var</b> ({{ ev.manual.date
        }}{{ ev.manual.auditedAt ? ` · denetlendi ${ev.manual.auditedAt.slice(0, 10)}` : ' · henüz denetlenmedi' }}).
        <span v-if="!compact">
          Çıktı: <a :href="ev.manual.link" target="_blank" rel="noopener">{{ ev.manual.link }}</a> · Not: “{{ ev.manual.note }}”
        </span>
      </template>
      <template v-else-if="ev.manualMissingLink">
        <b>Manuel onay kanıt sayılmadı: çıktı linki yok.</b>
        <span v-if="!compact"> Modül sayfasındaki “Manuel onay” formuna repo/çıktı linkini ekle.</span>
      </template>
      <template v-else>
        <b>{{ autoParts.length ? 've ' : '' }}Kanıt: manuel onay gerekiyor.</b>
        <span v-if="!compact">
          “Bitirdim” kriterinin çıktısını repoya koy, linkiyle birlikte Claude'a sun; onay cümlesini ve linki modül sayfasındaki
          “Manuel onay” alanına kaydet.
        </span>
      </template>
    </div>
  </div>
</template>

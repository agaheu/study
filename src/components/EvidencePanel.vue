<script setup lang="ts">
import { computed } from 'vue';
import { evidenceStatus } from '../lib/evidence';
import { useProgress } from '../stores/progress';
import type { Module } from '../types';

const props = withDefaults(defineProps<{ module: Module; compact?: boolean }>(), { compact: false });
const p = useProgress();
const ev = computed(() => evidenceStatus(props.module, p.tp));
const label = (id: string) =>
  ev.value.kind === 'sql-tasks'
    ? (p.tc.sqlTasks.find((t) => t.id === id)?.title ?? id)
    : (p.tc.quiz.find((q) => q.id === id)?.question ?? id);
const viewedNotEvidence = (id: string) => !!p.tp.sqlTasks[id]?.passedAt && !p.tp.sqlTasks[id]?.evidenceAt;
</script>

<template>
  <div class="note" :class="ev.ok ? 'ok' : 'info'">
    <template v-if="ev.kind === 'manual'">
      <template v-if="ev.ok && ev.manual">
        <b>Kanıt: manuel onay var</b> ({{ ev.manual.date
        }}{{ ev.manual.auditedAt ? ` · denetlendi ${ev.manual.auditedAt.slice(0, 10)}` : ' · henüz denetlenmedi' }}).
        <span v-if="!compact">
          Çıktı: <a :href="ev.manual.link" target="_blank" rel="noopener">{{ ev.manual.link }}</a> · Not: “{{ ev.manual.note }}”
        </span>
      </template>
      <template v-else-if="ev.manualMissingLink">
        <b>Kanıt sayılmadı: onayda çıktı linki yok.</b>
        <span v-if="!compact"> Modül sayfasındaki “Manuel onay” formuna repo/çıktı linkini ekle.</span>
      </template>
      <template v-else>
        <b>Kanıt: manuel onay gerekiyor.</b>
        <span v-if="!compact">
          “Bitirdim” kriterinin çıktısını repoya koy, linkiyle birlikte Claude'a sun; onay cümlesini ve linki modül sayfasındaki
          “Manuel onay” alanına kaydet.
        </span>
      </template>
    </template>
    <template v-else>
      <b
        >Kanıt: {{ ev.passed.length }}/{{ ev.required.length }}
        {{ ev.kind === 'sql-tasks' ? 'SQL görevi kanıtlı geçti' : 'quiz sorusu doğru' }}</b
      >
      <ul v-if="!compact" class="stack" style="margin: 6px 0 0; list-style: none; padding: 0">
        <li v-for="id in ev.required" :key="id">
          <span :class="ev.passed.includes(id) ? 'msg-ok' : 'small'">{{ ev.passed.includes(id) ? '✓' : '○' }}</span>
          <RouterLink v-if="ev.kind === 'sql-tasks'" :to="`/lab/sql/${id}`">{{ label(id) }}</RouterLink>
          <span v-else>{{ label(id) }}</span>
          <span v-if="ev.kind === 'sql-tasks' && viewedNotEvidence(id)" class="small"> — çözüm görüldü, yeniden çözülmeli</span>
        </li>
      </ul>
    </template>
  </div>
</template>

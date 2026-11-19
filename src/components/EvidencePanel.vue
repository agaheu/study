<script setup lang="ts">
import { computed } from 'vue';
import { sqlTasks, quiz } from '../lib/content';
import { evidenceStatus } from '../lib/evidence';
import { useProgress } from '../stores/progress';
import type { Module } from '../types';

const props = withDefaults(defineProps<{ module: Module; compact?: boolean }>(), { compact: false });
const p = useProgress();
const ev = computed(() => evidenceStatus(props.module, p.data));
const label = (id: string) =>
  ev.value.kind === 'sql-tasks'
    ? (sqlTasks.find((t) => t.id === id)?.title ?? id)
    : (quiz.find((q) => q.id === id)?.question ?? id);
</script>

<template>
  <div class="note" :class="ev.ok ? 'ok' : 'info'">
    <template v-if="ev.kind === 'manual'">
      <template v-if="ev.manual">
        <b>Kanıt: manuel onay var</b> ({{ ev.manual.date }}).
        <span v-if="!compact"> Not: “{{ ev.manual.note }}”</span>
      </template>
      <template v-else>
        <b>Kanıt: manuel onay gerekiyor.</b>
        <span v-if="!compact">
          “Bitirdim” kriterinin çıktısını Claude'a sun; onay cümlesini modül sayfasındaki “Manuel onay” alanına yapıştır.
        </span>
      </template>
    </template>
    <template v-else>
      <b
        >Kanıt: {{ ev.passed.length }}/{{ ev.required.length }}
        {{ ev.kind === 'sql-tasks' ? 'SQL görevi geçti' : 'quiz sorusu doğru' }}</b
      >
      <ul v-if="!compact" class="stack" style="margin: 6px 0 0; list-style: none; padding: 0">
        <li v-for="id in ev.required" :key="id">
          <span :class="ev.passed.includes(id) ? 'msg-ok' : 'small'">{{ ev.passed.includes(id) ? '✓' : '○' }}</span>
          <RouterLink v-if="ev.kind === 'sql-tasks'" :to="`/lab/sql/${id}`">{{ label(id) }}</RouterLink>
          <span v-else>{{ label(id) }}</span>
        </li>
      </ul>
    </template>
  </div>
</template>

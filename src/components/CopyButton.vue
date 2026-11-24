<script setup lang="ts">
import { ref } from 'vue';
import { copyText } from '../lib/clipboard';
import { useProgress } from '../stores/progress';

const props = withDefaults(
  defineProps<{
    text: string | (() => string);
    label?: string;
    /** Prepend the "[VKM] Modül … · Hafta …" context line. */
    context?: boolean;
    moduleId?: number;
    variant?: string;
  }>(),
  { label: 'Kopyala', context: false, moduleId: undefined, variant: 'sec' },
);
const emit = defineEmits<{ copied: [] }>();
const p = useProgress();
const state = ref<'idle' | 'ok' | 'fail'>('idle');

async function onClick() {
  const body = typeof props.text === 'function' ? props.text() : props.text;
  const text = props.context ? `${p.contextLine(props.moduleId)}\n\n${body}` : body;
  const ok = await copyText(text);
  state.value = ok ? 'ok' : 'fail';
  if (ok) emit('copied');
  setTimeout(() => (state.value = 'idle'), 1400);
}
</script>

<template>
  <button type="button" class="btn sm" :class="variant" @click="onClick">
    {{ state === 'ok' ? 'Kopyalandı' : state === 'fail' ? 'Kopyalanamadı' : label }}
  </button>
  <span class="sr-only" aria-live="polite">{{ state === 'ok' ? 'Panoya kopyalandı' : '' }}</span>
</template>

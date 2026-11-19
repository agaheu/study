<script setup lang="ts">
import { computed } from 'vue';
import { renderBlock, renderInline, renderPage } from '../lib/markdown';

const props = withDefaults(defineProps<{ src: string; mode?: 'inline' | 'block' | 'page' }>(), { mode: 'inline' });
const html = computed(() =>
  props.mode === 'page' ? renderPage(props.src) : props.mode === 'block' ? renderBlock(props.src) : renderInline(props.src),
);
</script>

<!-- eslint-disable vue/no-v-html -- content/ is trusted repo content; inline/block modes render with html disabled -->
<template>
  <span v-if="mode === 'inline'" v-html="html"></span>
  <div v-else v-html="html"></div>
</template>

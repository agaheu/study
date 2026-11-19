<script setup lang="ts">
import { computed } from 'vue';
import { page } from '../lib/content';
import { renderMarkdownPage } from '../lib/page';

const props = defineProps<{ name: string }>();
const pg = computed(() => page(props.name));
const html = computed(() => renderMarkdownPage(pg.value));
</script>

<template>
  <h2>{{ pg.meta.title }}</h2>
  <!-- eslint-disable-next-line vue/no-v-html -- content/pages is trusted repo content -->
  <div v-html="html"></div>
</template>

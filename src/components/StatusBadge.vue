<script setup lang="ts">
import { STATUS_LABEL } from '../lib/evidence';
import type { ModuleStatus } from '../lib/progress-format';

defineProps<{ status: ModuleStatus }>();
</script>

<template>
  <span class="status" :class="status">{{ STATUS_LABEL[status] }}</span>
</template>

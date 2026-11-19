<script setup lang="ts">
import type { Result } from '../lib/sql';

defineProps<{ result: Result | null; limit?: number }>();
</script>

<template>
  <div v-if="result" class="result">
    <p v-if="!result.columns.length" class="small" style="padding: 8px; margin: 0">Sonuç yok (komut çalıştı).</p>
    <table v-else>
      <thead>
        <tr>
          <th v-for="(c, i) in result.columns" :key="i" scope="col">{{ c }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(r, i) in result.values.slice(0, limit ?? 500)" :key="i">
          <td v-for="(v, j) in r" :key="j">
            <i v-if="v === null" class="small">NULL</i><template v-else>{{ v }}</template>
          </td>
        </tr>
      </tbody>
    </table>
    <p v-if="result.values.length > (limit ?? 500)" class="small" style="padding: 0 8px">
      İlk {{ limit ?? 500 }} satır gösterildi.
    </p>
  </div>
</template>

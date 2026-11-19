<script setup lang="ts">
import { ref } from 'vue';
import CopyButton from '../components/CopyButton.vue';
import Md from '../components/Md.vue';
import { site } from '../lib/content';
import { downloadText } from '../lib/clipboard';
import { getSandboxDb } from '../lib/sandbox';
import { useProgress } from '../stores/progress';

const p = useProgress();
const pythonExercises = p.tc.pythonExercises;
const csv = ref('');
const err = ref('');
async function make(table: string, download = false) {
  try {
    const [db, { runSQL, toCSV }] = await Promise.all([getSandboxDb(), import('../lib/sql')]);
    csv.value = toCSV(runSQL(db, `SELECT * FROM ${table}`));
    if (download) downloadText(`${table}.csv`, csv.value, 'text/csv');
    err.value = '';
  } catch (e) {
    err.value = 'SQL motoru yüklenemedi: ' + (e as Error).message;
  }
}
</script>

<template>
  <div class="card">
    <h3>Python / pandas alıştırmaları</h3>
    <p class="small"><Md :src="site.intros.labPython" /></p>
    <div class="toolbar">
      <button type="button" class="btn sm sec" @click="make('damage_reports')">damage_reports CSV'sini üret</button>
      <button type="button" class="btn sm sec" @click="make('shipments')">shipments CSV'sini üret</button>
      <button type="button" class="btn sm sec" @click="make('damage_reports', true)">damage_reports.csv indir</button>
      <button type="button" class="btn sm sec" @click="make('shipments', true)">shipments.csv indir</button>
    </div>
    <p v-if="err" class="msg-bad">{{ err }}</p>
    <label class="hidden" for="pycsv">CSV</label>
    <textarea
      id="pycsv"
      :value="csv"
      style="min-height: 90px"
      readonly
      placeholder="CSV burada görünür; kopyalayıp dosyaya kaydet."
    ></textarea>
    <details v-for="x in pythonExercises" :key="x.id">
      <summary>{{ x.title }}</summary>
      <p>
        {{ x.description }}<template v-if="x.expectedOutputNote"> {{ x.expectedOutputNote }}</template>
      </p>
      <div class="row"><CopyButton :text="x.solution" label="Kodu kopyala" /></div>
      <pre class="scroll">{{ x.solution }}</pre>
    </details>
  </div>
</template>

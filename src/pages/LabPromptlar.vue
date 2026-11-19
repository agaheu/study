<script setup lang="ts">
import CopyButton from '../components/CopyButton.vue';
import Md from '../components/Md.vue';
import { prompts, site } from '../lib/content';
import { buildReviewText } from '../lib/review';
import { useProgress } from '../stores/progress';

const p = useProgress();
const modules = p.tc.modules;
const reviewText = () => buildReviewText(prompts.progressReview.text, p.audit, p.snapshot());
</script>

<template>
  <div class="card">
    <h3>Claude ile çalışma promptları</h3>
    <p class="small"><Md :src="site.intros.labPrompts" /></p>
    <h4>Çalışma protokolü</h4>
    <ol>
      <li v-for="(s, i) in prompts.protocol" :key="i"><Md :src="s" /></li>
    </ol>
    <p class="small">
      Her kopyalanan promptun başına bağlam satırı eklenir: <code>{{ p.contextLine() }}</code>
    </p>
  </div>

  <div class="card">
    <h3>Genel</h3>
    <details open>
      <summary>{{ prompts.progressReview.title }}</summary>
      <p class="small">
        Prompt + denetim işaretleri + güncel ilerleme JSON'u birlikte kopyalanır. Repo linki vereceksen önce İlerleme → Dışa aktar
        ile dosyayı commit et.
      </p>
      <div class="row"><CopyButton :text="reviewText" context label="Kopyala (prompt + ilerleme)" variant="ok" /></div>
      <pre>{{ prompts.progressReview.text }}</pre>
    </details>
    <details>
      <summary>{{ prompts.weekly.title }}</summary>
      <div class="row"><CopyButton :text="prompts.weekly.text" context /></div>
      <pre>{{ prompts.weekly.text }}</pre>
    </details>
  </div>

  <div class="card">
    <h3>Modül promptları</h3>
    <details v-for="m in modules" :key="m.id">
      <summary>Modül {{ m.id }}: {{ m.title }}</summary>
      <div class="row">
        <CopyButton :text="m.claudePrompt" context :module-id="m.id" />
        <RouterLink :to="`/modul/${m.id}`" class="small">Modül sayfası →</RouterLink>
      </div>
      <pre>{{ m.claudePrompt }}</pre>
    </details>
  </div>
</template>

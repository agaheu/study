<script setup lang="ts">
import { computed, reactive } from 'vue';
import { useRouter } from 'vue-router';
import CopyButton from '../components/CopyButton.vue';
import Md from '../components/Md.vue';
import { site } from '../lib/content';
import { shortDate } from '../lib/dates';
import { formatDiagnosticAnswers } from '../lib/diagnostic-format';
import { useProgress } from '../stores/progress';

const props = defineProps<{ moduleId?: string }>();
const router = useRouter();
const p = useProgress();
const diagnostics = p.tc.diagnostics;
const d = computed(() => diagnostics.find((x) => String(x.moduleId) === props.moduleId) ?? diagnostics[0]);
const sel = computed({
  get: () => d.value.moduleId,
  set: (v: number) => router.replace(`/lab/teshis/${v}`),
});
const answers = computed(() => (d.value ? (p.tp.diagnostics[d.value.moduleId]?.answers ?? []) : []));
const shown = reactive<Record<string, boolean>>({});
const copyText = () => formatDiagnosticAnswers(d.value, answers.value);
function clear() {
  if (window.confirm('Bu modülün teşhis cevapları silinsin mi?')) p.clearDiag(d.value.moduleId);
}
</script>

<template>
  <p v-if="!d" class="note info">
    Bu yolda henüz teşhis yok. Modül promptuyla Claude'dan teşhis isteyebilirsin (Lab → Claude ile Çalış).
  </p>
  <div v-else class="card">
    <h3>Modül teşhisi</h3>
    <p class="small"><Md :src="site.intros.labDiag" /></p>
    <div class="toolbar">
      <label class="sr-only" for="dmod">Modül</label>
      <select id="dmod" v-model.number="sel" class="auto">
        <option v-for="x in diagnostics" :key="x.moduleId" :value="x.moduleId">{{ x.title }}</option>
      </select>
      <CopyButton
        :text="copyText"
        context
        :module-id="d.moduleId"
        label="Cevaplarımı kopyala"
        variant="ok"
        @copied="p.markDiagCopied(d.moduleId)"
      />
      <button type="button" class="btn sm sec" @click="clear">Bu modülü temizle</button>
    </div>
    <p v-if="p.tp.diagnostics[d.moduleId]?.copiedAt" class="small">
      Son gönderim (kopyalama): {{ shortDate(p.tp.diagnostics[d.moduleId]?.copiedAt) }}
    </p>
    <div v-for="(q, i) in d.questions" :key="q.id" class="q">
      <label :for="`ans-${q.id}`"
        ><b>{{ i + 1 }}.</b> <Md :src="q.prompt"
      /></label>
      <pre v-if="q.code" class="scroll">{{ q.code }}</pre>
      <textarea
        :id="`ans-${q.id}`"
        :value="answers[i] ?? ''"
        placeholder="Cevabın…"
        style="min-height: 70px; margin-top: 6px"
        @input="p.setDiagAnswer(d.moduleId, i, ($event.target as HTMLTextAreaElement).value)"
      ></textarea>
      <div style="margin-top: 6px">
        <button type="button" class="btn sm sec" :aria-expanded="!!shown[q.id]" @click="shown[q.id] = !shown[q.id]">
          {{ shown[q.id] ? 'Model cevabı gizle' : 'Model cevabı göster' }}
        </button>
        <div v-if="shown[q.id]" class="exp"><b>Model cevap:</b> {{ q.modelAnswer }}</div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import Md from '../components/Md.vue';
import { site } from '../lib/content';
import { evidenceStatus } from '../lib/evidence';
import { useProgress } from '../stores/progress';

const p = useProgress();
const r = computed(() => p.placement);
const assessment = computed(() => p.tc.assessment);
const modules = computed(() => p.tc.modules);
const title = (id: number) => modules.value.find((m) => m.id === id)?.title ?? '';
const resultNote = computed(() =>
  r.value?.declaredStart === modules.value[0]?.id
    ? 'Sıfırdan başlıyorsun; bu doğru bir başlangıç, programın tamamı buna göre yazıldı.'
    : 'Atladığın modüllerin "bitirdim" kriterini lab\'da bir kez göster; gösteremezsen o modülden başla.',
);
const evidenceRows = computed(() =>
  (r.value?.skippable ?? []).map((id) => {
    const m = modules.value.find((x) => x.id === id)!;
    return { m, ev: evidenceStatus(m, p.tp) };
  }),
);
</script>

<template>
  <h2>Seviye tespiti</h2>
  <p class="small"><Md :src="site.intros.seviye" /></p>

  <p v-if="!assessment || !r" class="note">Bu yolda henüz seviye tespiti yok.</p>
  <template v-else>
    <div class="card">
      <h3>Öz değerlendirme</h3>
      <fieldset v-for="s in assessment.skills" :key="s.key" class="q" style="margin: 10px 0">
        <legend>
          <b>{{ s.name }}</b>
        </legend>
        <label v-for="(t, i) in s.levels" :key="i" class="opt">
          <input type="radio" :name="`as_${s.key}`" :value="i" :checked="p.levels[s.key] === i" @change="p.setLevel(s.key, i)" />
          <span
            ><b>{{ i }}</b> — {{ t }}</span
          >
        </label>
      </fieldset>
      <button v-if="p.tp.assessment" type="button" class="btn sm sec" @click="p.resetAssessment()">Cevapları temizle</button>
    </div>

    <div class="card" aria-live="polite">
      <template v-if="!r.complete">
        <p class="small">{{ r.answered }}/{{ r.total }} madde işaretlendi. Tüm maddeleri işaretleyince sonuç burada görünür.</p>
      </template>
      <template v-else>
        <h3>Sonuç</h3>
        <p>
          <b>Başlangıç modülü:</b> Modül {{ r.start }} — {{ title(r.start) }}<br />
          <b>Başlangıç haftası:</b> Hafta {{ r.startWeek }} (program {{ r.durationWeeks }} hafta sürer)
        </p>
        <p v-if="r.declaredStart !== r.start" class="small">
          Beyana göre başlangıç Modül {{ r.declaredStart }} / Hafta {{ r.declaredStartWeek }} olurdu; kanıtı olmayan modüller
          atlanamadığı için Modül {{ r.start }}'den başlıyorsun.
        </p>
        <p>
          <b>Atlanabilir modüller (kanıt testini geçersen):</b>
          {{ r.skippable.length ? r.skippable.map((m) => 'Modül ' + m).join(', ') : 'yok' }}
        </p>
        <p><b>Sıfır/çok düşük beyan edilen alanlar:</b> {{ r.gaps.length ? r.gaps.join(', ') : 'yok' }}</p>
        <div class="note">
          {{ resultNote }}
          Sonuç yerel olarak saklandı; Program sekmesi başlangıç haftasını işaretler.
        </div>
      </template>
    </div>

    <div class="card">
      <h3>Kanıt testi</h3>
      <p class="small"><Md :src="site.intros.seviyeKanit" /></p>
      <p class="small">
        Kural (K2): modül atlamak için beyan yetmez. Kanıt = ilgili SQL görevlerinin sandbox'ta çözüme bakmadan “geçti” olması ya
        da Claude onayının çıktı linkiyle birlikte modül sayfasına kaydedilmesi.
      </p>
      <p v-if="!r.complete || !r.skippable.length" class="small">Atlanacak modül yok.</p>
      <div v-for="row in evidenceRows" :key="row.m.id" class="q">
        <div class="spread">
          <RouterLink :to="`/modul/${row.m.id}`"
            ><b>Modül {{ row.m.id }}: {{ row.m.title }}</b></RouterLink
          >
          <span class="status" :class="row.ev.ok ? 'evidenced' : 'in-progress'">{{
            row.ev.ok ? 'Atlanabilir (kanıtlı)' : 'Atlanamaz — kanıt yok'
          }}</span>
        </div>
        <p class="small" style="margin: 6px 0 0">
          <template v-if="row.ev.kind === 'manual'">
            {{
              row.ev.ok && row.ev.manual
                ? `Manuel onay: ${row.ev.manual.date}${row.ev.manual.auditedAt ? '' : ' (henüz denetlenmedi)'}`
                : row.ev.manualMissingLink
                  ? 'Onay var ama çıktı linki yok; kanıt sayılmıyor (modül sayfasında linki ekle).'
                  : 'Gerekli: Claude onayı + çıktı linki (modül sayfasında “Manuel onay”).'
            }}
          </template>
          <template v-else>
            Gerekli: SQL görevleri {{ row.ev.required.join(', ') }} · geçen:
            {{ row.ev.passed.length ? row.ev.passed.join(', ') : 'yok' }} ·
            <RouterLink :to="`/lab/sql/${row.ev.required.find((x) => !row.ev.passed.includes(x)) ?? row.ev.required[0]}`"
              >Sandbox'a git</RouterLink
            >
          </template>
        </p>
      </div>
    </div>
  </template>
</template>

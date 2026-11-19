# content/ değişiklik günlüğü

Bu dosya `legacy/index.html`'den taşınan içeriğe yapılan **eklemeleri** ve **önerileri** kaydeder. Taşınan metinler birebirdir.

## 2026-11-19 — Faz 3: sesli anlatım

### Eklendi (YENİ içerik — onay PR incelemesiyle)
- `prompts.json` → `spokenReview`: sesli cevabın transkriptini Yapı/Spesifiklik (1–5) puanlaması için Claude promptu.

## 2026-11-19 — Faz 2: Python ve istatistik otomatik kontrolü

### Eklendi (YENİ içerik — kullanıcı onayı PR incelemesiyle)
- `tracks/da-ae/python-exercises/istatistik.json`: 3 yeni istatistik alıştırması (Modül 7), otomatik kontrollü:
  - **py07** Ortalama mı medyan mı? (çarpıklık)
  - **py08** Onay oranı için %95 güven aralığı (normal yaklaşım, n·p̂ ≥ 10 koşulu)
  - **py09** A/B testi için grup başına örneklem büyüklüğü (p₁ = 0,70 → p₂ = 0,75, α = 0,05, güç = 0,80; beklenen 1251)

### Değişti
- `python-exercises.json`: her alıştırmaya `check` (otomatik kontrol metadata'sı) eklendi. Metinler aynı.
- Modül 0, 6, 7 `evidence`: Python alıştırmaları + manuel onay (önce yalnızca manuel).
- `site.json` → `intros.labPython`: "Tarayıcıda Python çalıştırmıyorum…" metni, Python artık tarayıcıda çalıştığı için yeniden yazıldı.

## 2026-11-19 — Faz 1: yollar ve kanıt sıkılaştırma

### Taşındı
- Müfredata ait tüm dosyalar `content/tracks/da-ae/` altına taşındı (metin değişmedi; `tests/content.spec.ts` legacy eşitliğini yeni yolda doğrular).

### Eklendi (yeni metin)
- `tracks/da-ae/track.json`, `tracks/de/track.json` (yol başlıkları, açıklamalar, DE açılma koşulu, DE içerik üretim promptu `authoringPrompt`).
- `tracks/de/modules/index.json`: boş. DE içeriği henüz yok, uydurulmadı.
- `prompts.json` → `progressReview` denetim adımlarıyla yeniden yazıldı; `protocol` 3. ve 4. adım çözüm-görüldü ve link kuralına göre güncellendi.

## 2026-11-19 — v1 taşıma

### Taşındı (birebir)
- `courses.json` (41 kurs), `modules/` (13 modül), `sql-tasks.json` (10 görev), `quiz.json` (21), `flashcards.json` (24), `mock-interview.json` (10), `python-exercises.json` (6), `diagnostics/` (Modül 0, 1, 2), `assessment.json`, `program.json` (20 hafta + sabit rutinler), `sources.json` (49 link), `pages/ozet.md`, `pages/piyasa.md`.
- `sql-seed.sql`: legacy `seedDB()` (seed 42) bir kez çalıştırıldı, çıktı sabitlendi.

### Eklendi (metadata, içerik değil)
- Her öğeye `id`; quiz/flashcard/mock/python öğelerine `moduleId`; SQL görevlerine `expectedColumns`, `difficulty`, `moduleId`; modüllere `slug`, `prerequisites`, `evidence`; kurslara `verified`/`verifyNote`; program haftalarına `moduleIds`. Eşleme kuralları `DECISIONS.md`'de.
- Metin biçimi: legacy HTML işaretleri Markdown'a çevrildi (`<b>` → `**`, `<code>` → `` ` ``, `&amp;`/`&lt;` → karakter). Anlam değişmedi.

### Eklendi (yeni metin)
- `prompts.json` → `protocol` (Claude ile çalışma protokolü, görev tanımı 5.2'den) ve `progressReview` promptu ("İlerleme raporunu Claude'a gönder"). `weekly` promptu legacy'den birebir.
- `site.json` → `footer`: "başka cihaza taşınmaz" ifadesi, yeni dışa aktarma özelliğine göre "taşımak için İlerleme → Dışa aktar" olarak güncellendi.
- `python-exercises.json` → legacy açıklamalarındaki "Beklenen/Sandbox görev X ile …" cümlesi `expectedOutputNote` alanına ayrıldı (metin aynı; site ikisini art arda gösterir).

### Öneriler (uygulanmadı)
- Teşhis yalnızca Modül 0, 1, 2 için var. Modül 3–12 için teşhis dosyası eklenebilir (`content/diagnostics/NN.json`).
- Görev tanımı 42 kurs diyor; legacy'de 41 kurs var. Eksik bir kurs varsa kaynağıyla birlikte eklenmeli.
- Modül 3–12'nin kanıtı `manual`. Bu modüller için otomatik kontrol edilebilen lab öğeleri (ör. modelleme quiz seti) eklenirse `evidence.kind` `quiz` yapılabilir.

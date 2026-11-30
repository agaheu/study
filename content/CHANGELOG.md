# content/ değişiklik günlüğü

Bu dosya `legacy/index.html`'den taşınan içeriğe yapılan **eklemeleri** ve **önerileri** kaydeder. Taşınan metinler birebirdir.

## 2026-11-30 — Teşhis soruları, DE quiz ve flashcard

### Eklendi (YENİ içerik — onay PR incelemesiyle)
- `tracks/da-ae/diagnostics/03.json` … `12.json`: Modül 3–12 için 5'er teşhis sorusu ve model cevabı (50 soru). Sorular ilgili modülün `topics` / `notes` alanlarındaki konulardan türetildi; sandbox şemasındaki gerçek sütun adları kullanıldı.
- `tracks/de/diagnostics/00.json` … `10.json`: DE Modül 0–10 için 5'er teşhis sorusu (55 soru).
- `tracks/de/quiz.json`: 24 çoktan seçmeli soru (Modül 0–8).
- `tracks/de/flashcards.json`: 33 kart (Modül 0–8).
- Yeni rakam, yüzde veya fiyat eklenmedi. Model cevapları genel kabul görmüş teknik tanımlardır; her biri ayrı bir kaynağa karşı doğrulanmadı. Yanlış bulduğun cevabı düzeltmek için ilgili JSON'u değiştirmen yeterli.

### Doğrulandı
- Google Professional Data Engineer sınav ücreti: resmi sayfada "Registration fee: $200", süre 2 saat (2026-11-30). `tracks/de/modules/10-sertifika-basvuru.json` notu ve `sources` güncellendi.

## 2026-11-20 — Data Engineer yolu: seviye tespiti

### Eklendi (YENİ içerik — onay PR incelemesiyle)
- `tracks/de/assessment.json`: 9 beceri × 4 seviye, modül → hafta eşlemesi, atlama kuralları (seviye ≥ 2), DE'ye özel kanıt testi açıklaması (`evidenceHint`).

## 2026-11-20 — Data Engineer yolu: taslak içerik

### Eklendi (YENİ içerik, TASLAK — kullanıcı onayı PR incelemesiyle; aktif yapılana kadar `draft: true`)
- `tracks/de/modules/`: 11 modül (Üretim Python, Docker/Git/CI, AWS, modelleme ve depolama, Spark, ileri orkestrasyon, veri kalitesi, streaming, sistem tasarımı, capstone, sertifika ve başvuru). Kullanıcı kararları: cloud = AWS, 16 hafta.
- `tracks/de/program.json`: 16 haftalık program + sabit rutinler.
- `tracks/de/sql-tasks.json`: 3 otomatik kontrollü SQL görevi (gaps & islands, sessionization, olay verisinden SCD2).
- `tracks/de/python-exercises.json`: 3 otomatik kontrollü Python alıştırması (pandas'sız toplulaştırma, idempotent upsert, olay zamanı/watermark/geç veri).
- `tracks/de/mock-interview.json`: 4 İngilizce system design sorusu ve cevap iskeleti.

### Kaynaklar
- Modüllerdeki `sources` linklerinin hepsi 2026-11-20'de açılıp sayfa başlığıyla doğrulandı. Açılamayanlar (Arrow Parquet sayfası 404; Prefect ve Dagster başka alan adına yönleniyor) eklenmedi; Prefect/Dagster/Kestra metinde yalnızca kavram düzeyinde adıyla geçiyor.
- Kontrol edilen iddialar: AWS DEA-C01 (150 USD, 65 soru, 130 dk), Databricks Data Engineer Associate ($200), Airflow Best Practices (top-level kod, görevlerin her yeniden çalıştırmada aynı sonucu üretmesi / UPSERT). Piyasa yüzdeleri mevcut `pages/piyasa.md`'den alındı (yeni rakam yok). Google PDE ücreti ($200) piyasa notlarından; bu turda doğrulanmadı.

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

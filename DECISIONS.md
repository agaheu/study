# Kararlar (DECISIONS)

Görev tanımındaki değişmez kararlar (K1–K10) uygulandı. Aşağıdakiler, görev tanımında olmayan veya görev tanımıyla `legacy/index.html` arasında çelişki çıkan yerlerde alınan kararlardır.

## Çelişkiler ve sapmalar

| # | Konu | Karar | Neden |
|---|---|---|---|
| D-01 | Kurs sayısı | `courses.json` **41** kurs. Görev tanımı 42 diyor. | `legacy/index.html` içindeki `COURSES` dizisinde 41 kayıt var. İçerik uydurmak yasak. Test (`content.spec.ts`) legacy sayısını doğrular. |
| D-02 | Seviye tespiti test senaryosu "sql=2 diğerleri 0 → Modül 2/Hafta 5" | Legacy kuralı **birebir** korundu. Bu girdide sonuç **Modül 0 / Hafta 1**. "Modül 2 / Hafta 5" sonucu `temel=2, py=2, sql=2` girdisinde çıkar; test bu iki durumu ayrı ayrı doğrular. | Legacy `calc()`: Modül 0 atlanmak için `temel ≥ 2` **ve** `py ≥ 2` ister; sıra korunduğu için Modül 0 atlanmadan Modül 2'ye geçilemez. "Legacy'deki mantık birebir" kuralı ile senaryo metni çelişiyor; K1 (sıfır varsayımı) legacy kuralıyla uyumlu. **Öneri:** Senaryo kasıtlıysa kural değişikliği kullanıcı onayıyla yapılmalı. |
| D-03 | `sql.js` wasm dosyası | `public/` yerine Vite `?url` importu ile `dist/assets/` altına kopyalanıyor. | Sürüm `node_modules` ile otomatik eşleşir, elle kopyalama gerekmez. CDN bağımlılığı yine yok; dosya sitenin kendi origin'inden gelir ve yalnızca SQL/Python lab sayfasında yüklenir (lazy). |
| D-04 | Dışa aktarma dosya adı | Tarayıcı `YYYY-MM-DD.json` indirir; kullanıcı `progress/` klasörüne koyar. | Tarayıcı dosyayı bir klasör yoluyla indiremez. |

## Metadata eşlemeleri (içerik değil)

- **D-10 `moduleId`** (quiz/flashcard/mock/python): içerikteki konuya göre atandı. Quiz: SQL soruları 1 veya 2 (anti-join, HAVING → 1; RANK, dedup, "sorgu yavaş" → 2), Modelleme → 3, Power BI → 5, Python → 6, İstatistik → 7, dbt/ETL → 10, idempotency/Airflow → 11, İletişim → 8. Flashcard ve mock aynı mantıkla. Python 1–5 → 6, Python 6 (iki-oran testi) → 7. Tam liste `scripts/extract-legacy.mjs` başındaki sabitlerde.
- **D-11 `program.weeks[].moduleIds`**: hafta başlığındaki "(Modül …)" ifadesinden. Hafta 19 başlığında modül yok; "Capstone" (Modül 11) ve "PL-300 kararı" (Modül 12) maddeleri nedeniyle `[11, 12]`.
- **D-12 `prerequisites`**: `[id-1]` (doğrusal). Legacy'de sıra değişmez ve seviye tespiti modülleri 0→12 sırasıyla yürür.
- **D-13 `evidence`**: Modül 1 → SQL görev 1–5, Modül 2 → SQL görev 6–10, diğerleri `manual` (görev tanımı 3.3).
- **D-14 `difficulty`**: Modül 1 görevleri `temel`, Modül 2 görevleri `ileri`.
- **D-15 `verified`**: Açıklamasında "doğrulanamadı / doğrula" geçen kurslar `false` (freeCodeCamp, DE Zoomcamp). Diğerleri `true`; legacy notu: "'Ücretsiz' etiketi kaynak sayfasından doğrulanmış".
- **D-16 `expectedColumns`**: görev açıklamasındaki "Sütunlar: …" ifadesinden; `sql.spec.ts` referans çözümün sütunlarıyla eşleştiğini doğrular.
- **D-17 Python `expectedOutputNote`**: legacy açıklamasındaki "Beklenen…/Sandbox görev X ile…" cümlesi bu alana ayrıldı. Site iki alanı art arda göstererek legacy metnini aynen üretir.

## Davranış kararları

- **D-20 Kanıt (K2) ve başlangıç**: Seviye tespiti iki başlangıç hesaplar. *Beyana göre* (legacy kuralı) ve *geçerli* (kanıtla). Beyanla atlanabilen ama kanıtı olmayan ilk modül geçerli başlangıç olur. Program sayfası geçerli başlangıç haftasını vurgular. Export'taki `assessment.startModule/startWeek` geçerli değerdir.
- **D-21 Modül durumu**: Kullanıcı `not-started / in-progress / self-done` seçer. `evidenced` hiçbir zaman elle seçilmez. Kanıt koşulu sağlanınca otomatik hesaplanır. (Faz 1'de üst bar değişti, bkz. F-01.)
- **D-22 İçe aktarma birleştirmesi**: Anahtar bazında birleşim. Çakışmada `updatedAt` değeri daha yeni olan dosya kazanır. İstisna: geçilmiş SQL görevi asla silinmez (en erken `passedAt`, en yüksek `attempts`), çünkü geçiş bir kanıttır. Haftalık notlar birleşir, tekrarlar atılır.
- **D-23 Eski sürüm uyumu**: `version` alanı olmayan dosya v1 kabul edilir, eksik bölümler boş doldurulur. `version > 1` reddedilir ("siteyi güncelle").
- **D-24 Bağlam satırı**: Faz 1'de değişti (F-07). Kural: Modül sayfasında o modülün id'si kullanılır. Diğer yerlerde başlangıç modülünden itibaren bitmemiş ilk modül. Hafta = başlangıç haftasından itibaren işaretlenmemiş maddesi olan ilk hafta.
- **D-25 "Serbest çalışma"**: Legacy `TASKS` içindeki çözümsüz serbest mod içerik değil, arayüz seçeneği. `sql-tasks.json`'da yok, SQL sayfasında seçenek olarak var.
- **D-26 SQL taslakları**: Editördeki sorgu görev bazında `localStorage`'da saklanır (`vkm:sql-draft:*`), export'a girmez.
- **D-27 Flashcard tekrar sırası**: "tekrar" işaretliler önce, sonra hiç işaretlenmemişler, en son "biliyorum". Kartlar işaretlenince yerinden oynamaz; sıra "Yeniden sırala" ile güncellenir.
- **D-28 Markdown**: `content/pages/*.md` güvenilir repo içeriği olarak HTML'e izin verir (kart/not düzeni için). Diğer alanlar (notlar, girişler, protokol) HTML kapalı render edilir. Quiz/mock/kurs metinleri düz metindir.
- **D-29 İçerik koleksiyonları**: `quiz.json` gibi ana dosyaya ek olarak aynı yoldaki `quiz/*.json` klasöründeki dosyalar da yüklenir (ör. `content/tracks/da-ae/quiz/*.json`). Böylece yeni soru seti tek dosya olarak eklenebilir, kod değişmez.
- **D-30 Site metinleri**: Başlık, alt başlık, footer, sayfa giriş paragrafları ve SQL şema metni `content/site.json`'da. Footer'daki "başka cihaza taşınmaz" ifadesi yeni dışa aktarma özelliği nedeniyle güncellendi (`content/CHANGELOG.md`).
- **D-31 CI**: Workflow her branch push'unda ve PR'da validate → lint → test → build çalıştırır. Pages'e yalnızca `main` deploy edilir. `vite.config.ts` `base` değerini `GITHUB_REPOSITORY`'den alır (`/study/`).
- **D-32 Mobil**: Alt başlık 600px altında yalnızca Özet sayfasında görünür (üst alanı kısaltmak için). Tablolar yatay kaydırılır. Sayfalar 380px'te yatay taşma olmadan test edildi.

## Faz 1 (zayıflık giderme + Data Engineer hazırlığı)

Kullanıcıyla birlikte tespit edilen zayıflıklar ve kararlar. Görev tanımındaki bazı v1 davranışları bilerek değiştirildi; her biri aşağıda.

- **F-01 Kanıtlı ilerleme (Z1)**: Üst bardaki ana yüzde artık legacy formülü (`0.5 program + 0.25 modül + 0.15 sql + 0.10 quiz`) değil. Yerine **kanıtlı modüllerin saat payı** geçti: `hours` aralığının ortası ağırlık ("12-15 saat" → 13,5). Program maddeleri, "bitirdim" beyanları ve quiz ayrı "aktivite" satırında, yüzdeye girmez. Sebep: legacy formülün %75'i beyana dayanıyordu ve K2 ile çelişiyordu. *Görev tanımı 4.1'den sapma.*
- **F-02 Çözüm görüldü (Z5)**: "Çözümü göster" açılınca `solutionViewedAt` kaydedilir, editör taslağı silinir. Taslak, kanıt gelene kadar saklanmaz. Sonraki 24 saat içindeki doğru sonuç `passedAt` yazar ama `evidenceAt` yazmaz. Kanıt için 24 saat sonra boş editörde yeniden çözmek gerekir. Kanıttan sonra çözüme bakmak kanıtı silmez.
- **F-03 Yapıştırma sinyali**: Editöre 40+ karakter yapıştırıldıysa ve kanıt geçişi o oturumda geldiyse `pastedPass: true`. Kanıtı engellemez (kişi kendi kodunu VS Code'dan yapıştırıyor olabilir); yalnızca denetim işaretidir.
- **F-04 Manuel onay linki (Z2)**: Manuel onay `link` (https) olmadan kaydedilemez; linksiz eski onay kanıt sayılmaz. `auditedAt`: kullanıcı haftalık değerlendirmede Claude'un denetiminden geçtiyse "Denetimden geçti" ile işaretler. Onay düzenlenince sıfırlanır.
- **F-05 Denetim işaretleri (Z7)**: `src/lib/audit.ts` işaretleri çıkarır (liste: `progress/README.md`). İşaretler İlerleme sayfasında gösterilir ve "İlerleme raporunu Claude'a gönder" metnine eklenir. Haftalık prompt Claude'dan önce denetim yapmasını ister: linkleri açmasını, her manuel onay ve uyarı için soru sormasını. Eşikler: 5 dakikada 3+ kanıt geçişi.
- **F-06 Yollar (tracks)**: Müfredata ait içerik `content/tracks/<yol>/` altına taşındı. Kök dizinde yalnızca yoldan bağımsız içerik kaldı (kurslar, kaynaklar, sayfalar, site metinleri, genel promptlar, SQL seed). *Görev tanımı 3.2 dizin yapısından sapma*, kullanıcının Data Engineer genişlemesi talebi üzerine (görev tanımı 10'daki `content/tracks/` v2 adayının öne çekilmesi).
- **F-07 Bağlam satırı**: `[VKM] Yol {yol} · Modül {id} · Hafta {n} · Kanıtlı ilerleme %{p} · Son export: {YYYY-MM-DD|yok}`. Yol eklendi; yüzde kanıtlı yüzde oldu. *Görev tanımı 4.1 formatından sapma.*
- **F-08 Progress v2**: `activeTrack` + `tracks.<yol>` yapısı. v1 dosyaları `tracks["da-ae"]` altına taşınır. v1 SQL geçişleri kanıt kalır ama `fromV1` ile işaretlenir (o sürüm çözüme bakılmasını kaydetmiyordu). v1 manuel onayları linksiz olduğu için kanıt sayılmaz.
- **F-09 Data Engineer yolu**: `content/tracks/de/` iskelet. `status: draft`, modül yok. `unlock`: da-ae Modül 10 ve 11 kanıtlı (K3: DE, Faz 4 sonrası). Açılsa bile modülü olmayan yol etkinleştirilemez. İçerik üretimi için `authoringPrompt` (Müfredat → Öğrenme yolları'ndan kopyalanır). Taslak modüller `draft: true` + `sources` alanı taşır. Aktif yolda taslak modül doğrulamadan geçmez. DE içeriği uydurulmadı; kaynaklı üretim ve kullanıcı onayı bekliyor.

## Bilinen sınırlamalar

- Lighthouse skoru bu ortamda ölçülmedi. Yapılanlar: route bazlı kod bölme; sql.js + wasm (~690 KB, gzip ~340 KB) yalnızca SQL/Python lab'ında yükleniyor. Ana JS paketi gzip ~95 KB.
- GitHub Pages'in açık olması gerekir (Settings → Pages → Source: **GitHub Actions**). Özel (private) repoda Pages ücretli plan ister (K7 ile çelişir); repo public olmalı.

## Öneriler (uygulanmadı)

- Modül 3–12 için teşhis dosyaları ve otomatik kontrol edilebilir kanıt (ör. modül bazlı quiz seti → `evidence.kind: "quiz"`).
- Seviye tespitindeki "Kanıt testi" Python alıştırma 1'i istiyor. Python kontrolü v1'de tarayıcıda yok, bu yüzden Modül 0 kanıtı manuel onaydır.

## v2 adayları (yapılmadı)

- **Pyodide** ile tarayıcı içi Python alıştırma kontrolü (Python alıştırmaları ve Modül 0/6 kanıtı otomatikleşir).
- **Anthropic API ile canlı tutor** (maliyet ölçümü sonrası, Hafta 13+). v1'de API çağrısı yok (K4).
- **Vercel'e taşıma**, yalnızca sunucu tarafı gerekirse.
- **Çoklu konu** (IICL/IMDG gibi): Faz 1'deki yol yapısıyla mümkün; yeni bir `content/tracks/<yol>/` klasörü yeterli.
- **Çoklu kullanıcı** ve **gerçek spaced repetition algoritması** (SM-2 vb.).

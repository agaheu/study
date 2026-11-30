# Kararlar (DECISIONS)

Görev tanımındaki değişmez kararlar (K1–K10) uygulandı. Aşağıdakiler, görev tanımında olmayan veya görev tanımıyla `legacy/index.html` arasında çelişki çıkan yerlerde alınan kararlardır.

## Çelişkiler ve sapmalar

| # | Konu | Karar | Neden |
|---|---|---|---|
| D-01 | Kurs sayısı | `courses.json` **41** kurs. Görev tanımı 42 diyor. | `legacy/index.html` içindeki `COURSES` dizisinde 41 kayıt var. İçerik uydurmak yasak. Test (`content.spec.ts`) legacy sayısını doğrular. **Kullanıcı kararı (2026-11-30):** 41 olarak kalır. |
| D-02 | Seviye tespiti test senaryosu "sql=2 diğerleri 0 → Modül 2/Hafta 5" | Legacy kuralı **birebir** korundu. Bu girdide sonuç **Modül 0 / Hafta 1**. "Modül 2 / Hafta 5" sonucu `temel=2, py=2, sql=2` girdisinde çıkar; test bu iki durumu ayrı ayrı doğrular. | Legacy `calc()`: Modül 0 atlanmak için `temel ≥ 2` **ve** `py ≥ 2` ister; sıra korunduğu için Modül 0 atlanmadan Modül 2'ye geçilemez. "Legacy'deki mantık birebir" kuralı ile senaryo metni çelişiyor; K1 (sıfır varsayımı) legacy kuralıyla uyumlu. **Kullanıcı kararı (2026-11-30):** legacy kuralı kalır; atlama zaten kanıt gerektirdiği (K2) için beyan tek başına modül atlatmaz. |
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

## Faz 2 (Python ve istatistik otomatik kontrolü)

Kullanıcı kararları (2026-11-19): Pyodide boyutu kabul; portfolyo repoları gizli kalacak (GitHub API ile otomatik repo kontrolü yok, kanıt link + Claude onayı); yeni içerik Claude üretir, kullanıcı PR incelemesinde onaylar; sesli anlatım için hem tarayıcı ses tanıma hem dikte (Faz 3).

- **F-10 Pyodide**: `pyodide@314.0.8` (npm, sürüm sabit). `scripts/fetch-pyodide.mjs` çalışma zamanını `node_modules`'tan kopyalar ve paketleri (pandas, statsmodels ve bağımlılıkları) Pyodide'nin kendi dağıtım adresinden indirir. Her dosya `pyodide-lock.json`'daki sha256 ile doğrulanır, `public/pyodide/`'a konur (gitignore). Site bunları kendisi servis eder; çalışma anında CDN yok. İndirme `npm run build/test/dev` öncesi otomatik çalışır, `.cache/pyodide`'da (CI'da `actions/cache`) saklanır. *Görev tanımında "Pyodide v1'de yok, v2 adayı" denmişti; kullanıcı kararıyla öne çekildi.*
- **F-11 Boyut (ölçüldü)**: çalışma zamanı ~13 MB + pandas ve bağımlılıkları 7,9 MB ≈ 21 MB, yalnızca "Python'u başlat" veya ilk "Çalıştır"da iner. statsmodels (+scipy) ~22 MB daha, yalnızca kod `statsmodels` içe aktarırsa iner.
- **F-12 Worker**: Python ayrı bir Web Worker'da çalışır; 90 sn'yi aşan kod (ör. sonsuz döngü) worker'ı sonlandırır, sayfa donmaz.
- **F-13 Kontrol yöntemi**: Alıştırmanın `check` alanı (metadata): `setup` (önce sessizce çalışan referans alıştırmalar, ör. py02 için py01'in `df`'i), `vars` (karşılaştırılan değişkenler), isteğe bağlı `reference`. Karşılaştırma SQL ile aynı mantıkta: satır sırası önemsiz, sayılar 2 ondalık, sütun adları büyük/küçük harf duyarsız, adsız index atılır. Skalerlerde tolerans. Mesajlar beklenen değeri göstermez.
- **F-14 py06 beraberlik**: Veride onay oranı en yüksek iki depo berabere (1,00). Hangisinin seçileceği koda bağlı; bu yüzden py06 referansı (`check.reference`) tüm berabere çiftler için iki-oran z-testini (havuzlanmış oran, iki yönlü; statsmodels `proportions_ztest` varsayılanıyla aynı) hesaplar ve herhangi birini kabul eder. `stat` işaretten bağımsız (abs).
- **F-15 Çözüm gösterimi**: Legacy'de Python çözümleri açıkta duruyordu. Artık SQL'deki gibi "Çözümü göster" arkasında ve aynı 24 saat kuralı (Z5) geçerli. *Görev tanımı 4.6'daki "çözüm kodu kopyalanabilir" davranışı korunuyor ama kanıt kuralına bağlandı.*
- **F-16 Kanıt birleşimi**: `evidence` artık `{ kind: "all", parts: [...] }` olabilir; tüm parçalar sağlanmalı. Modül 0 = py01 + manuel; Modül 6 = py01–py06 + manuel (notebook); Modül 7 = py06–py09 + manuel (sesli anlatım). Yeni parça türü `python`. Önceden bu modüller yalnızca manuel onaydı; artık daha sıkı.
- **F-17 Progress**: `tracks.<yol>.python` (SQL görevleriyle aynı alanlar). Sürüm 2 kaldı; alan yoksa boş doldurulur.
- **F-18 Ağ**: Bu çalışma ortamında Pyodide paketlerine erişim için kişisel `study` ortamı oluşturuldu (izinli: `cdn.jsdelivr.net`, `agaheu.github.io`). Node'un yerleşik fetch'i bu ortamda `NODE_USE_ENV_PROXY=1` ister; CI'da gerekmez.

## Faz 3 (sesli anlatım, Z4)

- **F-19 Yazıya dökme**: Kullanıcı kararı "ikisi de". (1) "Site dinlesin": tarayıcının Web Speech API'si (`SpeechRecognition`/`webkitSpeechRecognition`, `en-US`, sürekli). Ses tarayıcının servisinde işlenir (Chrome'da Google, Safari'de Apple); sayfa kayıttan önce bunu söyler. Sessizlikte kapanan tanıma, kullanıcı "Bitir" diyene kadar yeniden başlatılır. (2) "Klavye dikte": zamanlayıcı başlar, kullanıcı telefon klavyesinin mikrofonuyla yazar. Tarayıcı desteklemiyorsa (ör. Firefox) yalnızca (2) açıktır. Seçim `localStorage`'da hatırlanır. Kullanıcı testi (2026-11-25): iPhone + Chrome'da "Site dinlesin" çalıştı. iOS'ta Chrome WebKit motorunu kullandığı için sesin Apple servisinde işlenmesi beklenir (doğrulanmadı); sayfadaki not buna göre güncellendi. iPhone + Safari testi de geçti (2026-11-25).
- **F-20 Ön kontrol**: `src/lib/speech-metrics.ts` yerel, kaba sayım yapar: kelime, kelime/dk, adım işareti (first/second/then/finally, "1)"), sayı/metrik, dolgu kelimesi (um/uh/like/you know…). İpuçları: adım < 3, sayı < 2, süre aşımı, dolgu ≥ 5. Puan veya kanıt değildir.
- **F-21 Değerlendirme**: "Claude'a gönder" = bağlam satırı + `prompts.spokenReview` + soru/konu + ölçümler + transkript. Claude'un "Yapı X/5 · Spesifiklik Y/5" satırı sitede kaydedilir. Transkript değişince puan silinir.
- **F-22 Cuma anlatımı**: Mock sayfasının başında, şu anki haftanın konusu için 3 dakikalık kayıt; anahtar `cuma-<hafta>` (`tracks.<yol>.mock` altında). Mock soruları 2 dakika.
- **F-23 Kanıt**: Sesli cevaplar modül kanıtına otomatik bağlanmadı (Modül 7/8 manuel onayı Claude'un değerlendirmesine dayanır). Denetim işaretleri puansız transkriptleri ve puan ortalamasını Claude'a raporlar.

## Faz 5 (haftalık tekrar, Z6)

- **F-24 Havuz**: Aktif yoldaki kanıtlı SQL görevleri ve kontrollü Python alıştırmaları. Son doğrulamadan (`evidenceAt` veya son başarılı tekrar `lastReviewAt`) en az 7 gün geçmiş olmalı, askıda olmamalı. Manuel kanıtlar tekrara girmez (Claude denetimi kapsar).
- **F-25 Seçim**: ISO haftası (Pazartesi başlar, yerel saat) başına bir görev, sitenin ilk açıldığı anda atanır (`ensureWeeklyReview`). Önce son tekrarında başarısız olan görev, sonra en uzun süredir doğrulanmamış olan; eşitlikte içerik sırası. Rastgelelik yok; sonuç tekrarlanabilir.
- **F-26 Başarısızlık**: "Pes et (çözümü göster)", ya da hafta geçmeden doğru sonucu alamamak (yeni hafta açılınca "yapılmadı" sayılır). Yanlış "Kontrol et" denemeleri başarısızlık değildir; deneme sayısı kaydedilir. *Gerekçe: tatil gibi durumlarda da "yapılmadı" başarısız sayılır; bu bilinçli olarak sıkı tutuldu, unutmayı ölçmek için.*
- **F-27 Askı**: Aynı görevde üst üste 2 başarısızlık → `suspended: true`. Kanıt sayılmaz; modül "Tekrar gerekli" (`review-needed`) olur, seviye tespitinde atlanamaz. Lab'da yeniden doğru çözülünce (son 24 saatte çözüm görülmemişse) askı kalkar. Başarılı tekrar başarısızlık sayacını sıfırlar.
- **F-28 Tekrar ekranı**: Lab → Haftalık Tekrar. Boş editör, taslak saklanmaz, çözüm yalnızca "Pes et" ile görünür. Büyük yapıştırmadan sonra gelen geçiş denetim işareti olur.
- **F-29 Denetim**: askıdaki görevler, son 4 haftadaki yapılmayan/pes edilen tekrarlar ve yapıştırmalı geçişler haftalık Claude raporuna girer.

## Data Engineer yolu (taslak, 2026-11-20)

- **F-30 Kapsam**: Kullanıcı onayıyla 11 modül, 16 hafta, cloud = AWS (ilanlarda en sık geçen cloud, DEA-C01 daha ucuz). da-ae Modül 10–11 tekrar edilmez; yol, bu iki modül kanıtlı olunca açılır (F-09).
- **F-31 Kanıt**: Tarayıcıda kontrol edilebilenler otomatik: Modül 0 = DE Python 1–2 + manuel; Modül 3 = DE SQL 1–3 + manuel; Modül 7 = DE Python 3 + manuel. Diğerleri manuel (gizli repo linki + Claude denetimi; F-04). Modül 8'in bitirme kriteri mock sesli cevap puanına dayanır ama otomatik kanıta bağlanmadı (F-23).
- **F-32 Seviye tespiti**: (2026-11-20 güncellendi) `tracks/de/assessment.json` eklendi: 9 beceri (Modül 0–8'e birer tane), her biri 4 seviye; beyanla atlama için seviye ≥ 2 (seviye 2 = modülün bitirme kriterini şimdi yapabilirim). Capstone (9) ve sertifika/başvuru (10) beyanla atlanamaz. Kanıt şartı (K2) aynen geçerli. Yola özel kanıt testi metni `assessment.evidenceHint` alanında (yoksa `site.json` → `intros.seviyeKanit`).
- **F-33 Kontrol motoru**: Python kontrolüne sözlük ve liste karşılaştırması eklendi (sırasız, değerler 2 ondalık; sözlükte anahtar tipi önemli).
- **F-34 Ağ**: Kaynak doğrulaması için `study` ortamına resmi belge alan adları eklendi (kullanıcı onayıyla).
- **F-35 Önizleme**: Kilitli/taslak yolun modül listesi Müfredat → Öğrenme yolları altında görünür; içerik ayrıntısı PR'da incelenir.

## Bilinen sınırlamalar

- **Lighthouse (2026-11-24, Lighthouse 12.8.2, mobil varsayılan ayarlar: yavaşlatılmış 4G + CPU, canlı site)**: Ana sayfa performans 95, SQL Sandbox 96, Python 99, Müfredat 99 (hedef ≥ 85). En iyi uygulamalar ve SEO 100. SQL sayfası sql.js wasm dahil 518 KB, ana sayfa 157 KB. Pyodide (~21 MB) yalnızca "Python'u başlat" ile indiği için ölçüme girmez. Erişilebilirlik ölçümünde bulunan sorunlar düzeltildi (form etiketleri `display:none` ile gizliydi → `sr-only`; metin içi linkler altı çizili; başlık sırası; flashcard erişilebilir adı; kaynak linklerinde dokunma alanı); düzeltme sonrası 17 sayfanın hepsi 100 (yerel build). Canlı sitede tekrar ölçüm (2026-11-30, aynı ayarlar, 17 sayfa): erişilebilirlik, en iyi uygulamalar ve SEO hepsinde 100; performans 95–100 (en düşük SQL Sandbox 95, ana sayfa 96).
- GitHub Pages'in açık olması gerekir (Settings → Pages → Source: **GitHub Actions**). Özel (private) repoda Pages ücretli plan ister (K7 ile çelişir); repo public olmalı.

## Öneriler (uygulanmadı)

- Modül 3–12 için otomatik kontrol edilebilir kanıt (ör. modül bazlı quiz seti → `evidence.kind: "quiz"`). Teşhis dosyaları 2026-11-30'da eklendi (da-ae Modül 3–12, DE Modül 0–10).

## v2 adayları (yapılmadı)

- **Anthropic API ile canlı tutor** (maliyet ölçümü sonrası, Hafta 13+). v1'de API çağrısı yok (K4).
- **Vercel'e taşıma**, yalnızca sunucu tarafı gerekirse.
- **Çoklu konu** (IICL/IMDG gibi): Faz 1'deki yol yapısıyla mümkün; yeni bir `content/tracks/<yol>/` klasörü yeterli.
- **Çoklu kullanıcı** ve **gerçek spaced repetition algoritması** (SM-2 vb.).

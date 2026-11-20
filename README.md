# Veri Kariyeri Hazırlık Merkezi

Remote/global **Data Analyst → Analytics Engineer** hazırlığı için statik, interaktif site: piyasa raporu, kurslar, seviye tespiti, 13 modüllük müfredat, 20 haftalık program, SQL sandbox, teşhis, quiz, flashcard, mock mülakat, Python alıştırmaları ve Claude promptları.

- **Yayın adresi:** https://agaheu.github.io/study/ (GitHub Pages; kurulum aşağıda)
- **Kaynak artifakt:** `legacy/index.html` (dokunulmaz; tüm içerik buradan taşındı)

## Nasıl çalışır

```
content/ (JSON + Markdown)  →  Vite build  →  GitHub Pages
                                     ↓
                     tarayıcı: localStorage ilerleme
                                     ↓  İlerleme → Dışa aktar
                     progress/YYYY-MM-DD.json  →  commit  →  Claude okur, değerlendirir
```

- **İçerik ve kod ayrı (K5):** Tüm ders/soru/görev/kurs metni `content/` altında. Kod içinde içerik yok. Yeni içerik eklemek için: [CONTENT_AUTHORING.md](CONTENT_AUTHORING.md).
- **AI API yok (K4):** Öğretmenlik döngüsü "Kopyala → Claude sohbeti → değerlendirme". Her kopyalanan promptun başına `[VKM] Yol … · Modül … · Hafta … · Kanıtlı ilerleme %… · Son export: …` bağlam satırı eklenir.
- **Kanıt (K2):** Modül atlamak için beyan yetmez. SQL görevleri (Modül 1–2) ve Python/istatistik alıştırmaları (Modül 0, 6, 7) tarayıcıda otomatik kontrol edilir; çözüm görülerek yapılan geçiş sayılmaz. Diğer modüllerde Claude'un onay cümlesi **çıktı linkiyle** modül sayfasına kaydedilir.
- **Haftalık tekrar:** Her hafta kanıtlı bir SQL/Python görevi boş editörde yeniden çözülür; üst üste 2 başarısızlık kanıtı askıya alır (Lab → Haftalık Tekrar).
- **Kanıtlı ilerleme:** Ana yüzde yalnızca kanıtlı modüllerden gelir. İşaretler ve beyanlar ayrı "aktivite" satırındadır. Haftalık rapor, Claude'un denetlemesi için otomatik **denetim işaretleri** içerir.
- **Yollar:** `content/tracks/da-ae/` (aktif) ve `content/tracks/de/` (Data Engineer; taslak, da-ae Modül 10–11 kanıtlı olunca açılır).
- **İlerleme repo'da (K6):** Format ve birleştirme kuralları: [progress/README.md](progress/README.md).
- Alınan kararlar ve sapmalar: [DECISIONS.md](DECISIONS.md). İçerik değişiklikleri: [content/CHANGELOG.md](content/CHANGELOG.md).

## Geliştirme

Node 22 gerekir.

```bash
npm install
```

```bash
npm run dev
```

| Komut | Ne yapar |
|---|---|
| `npm run dev` | Yerel geliştirme sunucusu |
| `npm run build` | İçerik doğrulama + tip kontrolü + üretim build'i (`dist/`) |
| `npm run preview` | Build'i yerelde sunar |
| `npm test` | Vitest birim testleri |
| `npm run lint` | ESLint + Prettier kontrolü |
| `npm run validate:content` | `content/` dosyalarını şemaya ve çapraz referanslara göre doğrular |
| `npm run pyodide` | Pyodide çalışma zamanını ve paketlerini `public/pyodide/`'a koyar (sha256 doğrulamalı, `.cache/pyodide`'da önbellek). `dev`, `test`, `build` öncesi otomatik çalışır; ilk seferde internet gerekir (~42 MB) |
| `npm run extract:legacy` | `legacy/index.html` → `content/` (da-ae yolu) + `content/sql-seed.sql` (tek seferlik, idempotent; elle düzenlenmiş içeriğin üzerine yazar) |

## Yapı

```
content/            yoldan bağımsız içerik (kurslar, kaynaklar, sayfalar, site metinleri), schema/
content/tracks/     yollar: da-ae (aktif), de (taslak); her biri modules/, diagnostics/, quiz.json, …
progress/           kullanıcının commit ettiği ilerleme dosyaları
src/lib/            saf mantık: placement (seviye tespiti), sql (sandbox), progress-format, evidence, audit, content yükleyici
src/stores/         Pinia ilerleme store'u (localStorage, export/import)
src/pages/          sayfalar (hash router: /#/lab/sql, /#/modul/3 …)
scripts/            extract-legacy, gen-seed, validate-content
tests/              vitest
```

Stack: Vite, Vue 3, TypeScript, Vue Router (hash mode), Pinia, sql.js ve Pyodide (wasm, siteden servis edilir, çalışma anında CDN yok), markdown-it, Vitest, ESLint, Prettier.

## Yayına alma (GitHub Pages)

1. Repo **public** olmalı. Private repoda Pages ücretli plan ister.
2. GitHub → repo → **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Kod `main` branch'ine gelince `.github/workflows/deploy.yml` çalışır: `validate:content → lint → test → build → deploy`. Diğer branch'lerde ve PR'larda yalnızca kontroller çalışır.

Site `https://<kullanıcı>.github.io/<repo>/` adresinde açılır. `vite.config.ts`, `base` yolunu repo adından otomatik alır.

# İçerik ekleme rehberi (kod bilmeden)

Sitedeki her metin `content/` klasöründeki JSON veya Markdown dosyalarından gelir. Müfredata ait her şey bir **yol** (track) klasöründedir: `content/tracks/da-ae/` (Data/BI Analyst → Analytics Engineer, aktif) ve `content/tracks/de/` (Data Engineer, taslak). Aşağıda `<yol>` bu klasör adıdır. Kurslar, kaynaklar, sayfalar ve genel promptlar yoldan bağımsızdır (`content/` kökünde). Yeni soru, görev, teşhis veya modül eklemek için **kod değişmez**:

1. Claude'dan (veya elle) şemaya uyan JSON iste.
2. Dosyayı `content/` altına koy, commit et.
3. GitHub Actions dosyayı doğrular (`validate:content`). Yeşilse site otomatik yayınlanır. Kırmızıysa hata mesajı hangi dosyanın hangi alanının yanlış olduğunu söyler.

Şemalar: `content/schema/*.schema.json`.

## Nereye ne eklenir

| Ne | Dosya | Şema |
|---|---|---|
| Quiz sorusu | `content/tracks/<yol>/quiz.json` **veya** yeni dosya `content/tracks/<yol>/quiz/<ad>.json` | `quiz-question` |
| Flashcard | `content/tracks/<yol>/flashcards.json` veya `…/flashcards/<ad>.json` | `flashcard` |
| Mock mülakat sorusu (İngilizce) | `content/tracks/<yol>/mock-interview.json` veya `…/mock-interview/<ad>.json` | `mock-question` |
| Python alıştırması | `content/tracks/<yol>/python-exercises.json` veya `…/python-exercises/<ad>.json` | `python-exercise` |
| SQL görevi | `content/tracks/<yol>/sql-tasks.json` veya `…/sql-tasks/<ad>.json` | `sql-task` |
| Kurs | `content/courses.json` veya `content/courses/<ad>.json` | `course` |
| Kaynak linki | `content/sources.json` veya `content/sources/<ad>.json` | `source` |
| Modül teşhisi | `content/tracks/<yol>/diagnostics/NN.json` (NN = modül no, 2 hane) | `diagnostic` |
| Yeni modül | `content/tracks/<yol>/modules/NN-slug.json` **+** aynı klasördeki `index.json`'a satır | `module`, `module-index` |
| Haftalık program | `content/tracks/<yol>/program.json` | `program` |
| Seviye tespiti (beceriler, atlama kuralları, isteğe bağlı `evidenceHint`) | `content/tracks/<yol>/assessment.json` | `assessment` |
| Yol bilgisi (başlık, durum, açılma koşulu) | `content/tracks/<yol>/track.json` | `track` |
| Özet / Piyasa sayfası | `content/pages/ozet.md`, `piyasa.md` (frontmatter + Markdown) | `page` |
| Sayfa giriş metinleri, başlık | `content/site.json` | `site` |
| Genel promptlar, protokol | `content/prompts.json` | `prompts` |

Klasördeki ek dosyalar (`content/tracks/da-ae/quiz/*.json` gibi) bir **dizi** (`[ … ]`) içermelidir ve ana dosyadan sonra, dosya adı sırasıyla eklenir.

## Kurallar

- `id` benzersiz olmalı (aynı türde). Yeni öğeler için önek kullan: `q-m3-01`, `fc-m5-01`, `m-ae-01`…
- `moduleId` var olan bir modül olmalı (0–12).
- Quiz: `answerIndex` 0'dan başlar ve `options` içinde olmalı.
- Doğrulanmamış bilgi yazma; yazman gerekiyorsa metinde "(doğrulanmadı)" de, kurslarda `"verified": false` ve `verifyNote` kullan.
- Arayüz Türkçe; teknik terimler İngilizce. Mock mülakat soruları İngilizce.
- Eklemeyi `content/CHANGELOG.md`'ye bir satırla yaz.

## Örnek: yeni quiz dosyası

`content/tracks/da-ae/quiz/modul-3-ek.json`:

```json
[
  {
    "id": "q-m3-01",
    "category": "Modelleme",
    "question": "Degenerate dimension nedir?",
    "options": [
      "Boş bir dimension tablosu",
      "Fact tablosunda duran, kendi dimension tablosu olmayan anahtar (örn. report_id)",
      "SCD Type 3 sütunu",
      "Bridge table"
    ],
    "answerIndex": 1,
    "explanation": "Fatura/rapor numarası gibi; gruplama için kullanılır ama ayrı tabloya gerek yoktur.",
    "moduleId": 3
  }
]
```

(Bu yalnızca biçim örneğidir; repoda böyle bir dosya yok.)

## Örnek: yeni teşhis

`content/tracks/da-ae/diagnostics/NN.json` (biçim örneği; gerçek dosyalar aynı klasörde):

```json
{
  "moduleId": 3,
  "title": "Modül 3 — Veri modelleme",
  "questions": [
    { "id": "d3-1", "prompt": "Bir fact tablosunun **grain**'i ne demektir?", "modelAnswer": "…" },
    { "id": "d3-2", "prompt": "Bu tabloda grain nedir?", "code": "report_id | container_id | component | estimate_usd", "modelAnswer": "…" }
  ]
}
```

`prompt` Markdown destekler (`**kalın**`, `` `kod` ``). `code` alanı varsa soru altında kod bloğu olarak gösterilir.

## Örnek: modülün kanıt (evidence) türü

```json
"evidence": { "kind": "sql-tasks", "ref": ["6", "7", "8", "9", "10"] }
"evidence": { "kind": "quiz", "ref": ["q-m3-01", "q-m3-02"] }
"evidence": { "kind": "manual", "ref": [] }
```

`sql-tasks` / `quiz`: listedeki tüm öğeler sitede geçilince modül otomatik "kanıtlı" olur (SQL'de çözüm görülerek yapılan geçiş sayılmaz). `manual`: kullanıcı Claude'un onay cümlesini **ve çıktının https linkini** modül sayfasına kaydeder; link yoksa kanıt sayılmaz.

## Yeni yol (ör. Data Engineer) içeriği

`content/tracks/de/track.json` içindeki `authoringPrompt` sitede Müfredat → Öğrenme yolları altında kopyalanabilir. Süreç:

1. Claude önce modül listesi + program taslağı önerir; onaylarsın.
2. Claude modül dosyalarını üretir: her modülde `"draft": true` ve doğrulanmış kaynak linkleri (`"sources": [...]`).
3. Dosyalar `content/tracks/de/modules/` altına, satırları `index.json`'a eklenir. `track.json` `"status": "draft"` kaldıkça taslak modüller kabul edilir.
4. İçeriği gözden geçirip onaylayınca modüllerden `draft` alanı silinir, `track.json` `"status": "active"` yapılır. Aktif yolda `assessment.json` ve `program.json` zorunludur; taslak modül kabul edilmez (doğrulama hata verir).
5. Yol, `track.json` → `unlock` koşulu (da-ae Modül 10 ve 11 kanıtlı) sağlanana kadar sitede kilitli görünür.

## Claude'dan içerik isterken kullanılacak prompt

> `agaheu/study` reposundaki `content/schema/quiz-question.schema.json` şemasına uyan, `content/tracks/da-ae/quiz/` klasörüne konacak, Modül 3 (Kimball veri modelleme) için 5 quiz sorusu üret. Çıktı yalnızca bir JSON dizisi olsun; id'ler `q-m3-01`'den başlasın, `moduleId: 3`. Doğrulayamadığın bilgi yazma.

Dosya adını ve türünü değiştirerek diğer içerikler için de kullanılabilir.

## Doğrulama

GitHub Actions her push'ta doğrular. Bilgisayarda kontrol etmek istersen:

```bash
npm install
npm run validate:content
```

Çıktı `validate:content OK` ise içerik geçerli. Hata varsa satır satır listelenir, örneğin:

```
quiz/modul-3-ek.json[0]: /answerIndex must be integer
```

## GitHub web arayüzünden ekleme (telefon dahil)

1. Repo → `content/tracks/da-ae/` → **Add file → Create new file**, ad alanına `quiz/modul-3-ek.json` yaz (klasör kendiliğinden oluşur).
2. JSON'u yapıştır → **Commit changes**.
3. Repo → **Actions** sekmesinde iş yeşile dönünce site güncellenir (~1–2 dk).

## Python alıştırmasında otomatik kontrol (`check`)

```json
"check": {
  "setup": ["py01"],
  "vars": [{ "name": "out" }, { "name": "p", "tolerance": 0.001 }]
}
```

- `setup`: önce sessizce çalışacak alıştırmalar (onların `solution` kodu). Örn. `df`'i hazırlayan py01.
- `vars`: kullanıcının kodundan sonra referans sonuçla karşılaştırılan değişkenler. DataFrame'lerde satır sırası önemsiz, sayılar 2 ondalığa yuvarlanır. Sayılarda `tolerance` (varsayılan 0,01), `abs: true` işaretten bağımsız karşılaştırır. `columns` yalnızca bu sütunlara bakar, `dtypes` sütun tipini kontrol eder (ör. `{"approved": "bool"}`).
- `reference` (isteğe bağlı): referans için `solution` yerine çalışacak kod. Birden fazla doğru cevap varsa `_vkm_candidates` listesi tanımlar.
- Görev metninde kontrol edilen değişken adını (ör. "sonucu `out` değişkenine ata") açıkça yaz.
- Yerelde doğrulama: `npm test`. `tests/python.spec.ts` her alıştırmanın referans çözümünün kendi kontrolünü geçtiğini kontrol eder.

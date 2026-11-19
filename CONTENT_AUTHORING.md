# İçerik ekleme rehberi (kod bilmeden)

Sitedeki her metin `content/` klasöründeki JSON veya Markdown dosyalarından gelir. Yeni soru, görev, teşhis veya modül eklemek için **kod değişmez**:

1. Claude'dan (veya elle) şemaya uyan JSON iste.
2. Dosyayı `content/` altına koy, commit et.
3. GitHub Actions dosyayı doğrular (`validate:content`). Yeşilse site otomatik yayınlanır. Kırmızıysa hata mesajı hangi dosyanın hangi alanının yanlış olduğunu söyler.

Şemalar: `content/schema/*.schema.json`.

## Nereye ne eklenir

| Ne | Dosya | Şema |
|---|---|---|
| Quiz sorusu | `content/quiz.json` **veya** yeni dosya `content/quiz/<ad>.json` | `quiz-question` |
| Flashcard | `content/flashcards.json` veya `content/flashcards/<ad>.json` | `flashcard` |
| Mock mülakat sorusu (İngilizce) | `content/mock-interview.json` veya `content/mock-interview/<ad>.json` | `mock-question` |
| Python alıştırması | `content/python-exercises.json` veya `content/python-exercises/<ad>.json` | `python-exercise` |
| SQL görevi | `content/sql-tasks.json` veya `content/sql-tasks/<ad>.json` | `sql-task` |
| Kurs | `content/courses.json` veya `content/courses/<ad>.json` | `course` |
| Kaynak linki | `content/sources.json` veya `content/sources/<ad>.json` | `source` |
| Modül teşhisi | `content/diagnostics/NN.json` (NN = modül no, 2 hane) | `diagnostic` |
| Yeni modül | `content/modules/NN-slug.json` **+** `content/modules/index.json`'a satır | `module`, `module-index` |
| Haftalık program | `content/program.json` | `program` |
| Özet / Piyasa sayfası | `content/pages/ozet.md`, `piyasa.md` (frontmatter + Markdown) | `page` |
| Sayfa giriş metinleri, başlık | `content/site.json` | `site` |
| Genel promptlar, protokol | `content/prompts.json` | `prompts` |

Klasördeki ek dosyalar (`content/quiz/*.json` gibi) bir **dizi** (`[ … ]`) içermelidir ve ana dosyadan sonra, dosya adı sırasıyla eklenir.

## Kurallar

- `id` benzersiz olmalı (aynı türde). Yeni öğeler için önek kullan: `q-m3-01`, `fc-m5-01`, `m-ae-01`…
- `moduleId` var olan bir modül olmalı (0–12).
- Quiz: `answerIndex` 0'dan başlar ve `options` içinde olmalı.
- Doğrulanmamış bilgi yazma; yazman gerekiyorsa metinde "(doğrulanmadı)" de, kurslarda `"verified": false` ve `verifyNote` kullan.
- Arayüz Türkçe; teknik terimler İngilizce. Mock mülakat soruları İngilizce.
- Eklemeyi `content/CHANGELOG.md`'ye bir satırla yaz.

## Örnek: yeni quiz dosyası

`content/quiz/modul-3-ek.json`:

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

`content/diagnostics/03.json`:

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

`sql-tasks` / `quiz`: listedeki tüm öğeler sitede geçilince modül otomatik "kanıtlı" olur. `manual`: kullanıcı Claude'un onay cümlesini modül sayfasına kaydeder.

## Claude'dan içerik isterken kullanılacak prompt

> `agaheu/study` reposundaki `content/schema/quiz-question.schema.json` şemasına uyan, Modül 3 (Kimball veri modelleme) için 5 quiz sorusu üret. Çıktı yalnızca bir JSON dizisi olsun; id'ler `q-m3-01`'den başlasın, `moduleId: 3`. Doğrulayamadığın bilgi yazma.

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

1. Repo → `content/quiz/` (klasör yoksa `content/` içinde **Add file → Create new file**, ad alanına `quiz/modul-3-ek.json` yaz; klasör kendiliğinden oluşur).
2. JSON'u yapıştır → **Commit changes**.
3. Repo → **Actions** sekmesinde iş yeşile dönünce site güncellenir (~1–2 dk).

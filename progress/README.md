# progress/ — ilerleme dosyaları

Site ilerlemeyi tarayıcıda (`localStorage`) tutar. **İlerleme → Dışa aktar** ile `YYYY-MM-DD.json` dosyası iner. Bu dosya bu klasöre commit edilir. Claude haftalık değerlendirmede en son dosyayı okur. Başka cihazda devam etmek için **İlerleme → İçe aktar** ile aynı dosya seçilir.

## Commit (telefondan da olur)

1. Sitede **İlerleme → Dışa aktar**.
2. GitHub'da repo → `progress/` → **Add file → Upload files** → dosyayı seç.
3. Mesaj: `ilerleme YYYY-MM-DD` → **Commit changes**.

## Format (version 2)

```json
{
  "version": 2,
  "exportedAt": "2026-11-19T11:00:00+03:00",
  "updatedAt": "2026-11-19T10:58:12+03:00",
  "activeTrack": "da-ae",
  "tracks": {
    "da-ae": {
      "assessment": { "temel": 2, "py": 0, "sql": 0, "excel": 0, "model": 0, "bi": 0, "stat": 0, "mds": 0, "startModule": 0, "startWeek": 1, "takenAt": "…" },
      "modules": {
        "0": { "status": "in-progress", "practiceDone": [0, 1], "manualApproval": null },
        "3": { "status": "self-done", "practiceDone": [], "manualApproval": { "date": "2026-12-20", "note": "…", "link": "https://github.com/…", "auditedAt": null } }
      },
      "sqlTasks": {
        "1": { "attempts": 3, "passedAt": "…", "evidenceAt": "…", "solutionViewedAt": null },
        "6": { "attempts": 1, "passedAt": "…", "evidenceAt": null, "solutionViewedAt": "…" }
      },
      "python": { "py02": { "attempts": 2, "passedAt": "…", "evidenceAt": "…", "solutionViewedAt": null } },
      "quiz": { "q01": { "answer": 1, "correct": true, "at": "…" } },
      "flashcards": { "fc01": { "state": "know" } },
      "mock": { "m01": { "spokenAt": "…", "note": "…" } },
      "diagnostics": { "0": { "answers": ["…"], "copiedAt": "…" } },
      "program": { "3-1": true }
    }
  },
  "weeklyNotes": [{ "week": 1, "date": "2026-11-23", "note": "…", "track": "da-ae" }]
}
```

### Üst seviye

| Alan | Anlamı |
|---|---|
| `version` | Format sürümü. Şu an `2`. |
| `exportedAt` | Dosyanın dışa aktarıldığı an (yerel saat dilimiyle ISO 8601). |
| `updatedAt` | İlerlemenin son değiştiği an. İçe aktarmada çakışmayı bu çözer. |
| `activeTrack` | Sitede açık olan yol: `da-ae` (Data/BI Analyst → Analytics Engineer) veya `de` (Data Engineer). |
| `tracks` | Yol id → o yolun ilerlemesi (aşağıda). Hiç dokunulmamış yol dosyada yer almaz. |
| `weeklyNotes` | Haftalık notlar; `track` notun yazıldığı yol. |

### Yol ilerlemesi (`tracks.<id>`)

| Alan | Anlamı |
|---|---|
| `assessment` | Seviye tespiti. Beceri anahtarları 0–3 arası seviye. `startModule`/`startWeek`: **kanıt kontrolünden sonraki** başlangıç (K2). `takenAt`: sonucun hesaplandığı an. Yapılmadıysa `null`. |
| `modules` | Modül id → `status` (`not-started`, `in-progress`, `self-done`), `practiceDone` (işaretlenen uygulama maddeleri, 0'dan başlar), `manualApproval`. **`evidenced` dosyada tutulmaz**; kanıt koşulundan hesaplanır. |
| `modules.*.manualApproval` | `date`, `note` (Claude'un onay cümlesi), `link` (çıktının https linki; **zorunlu**, yoksa kanıt sayılmaz), `auditedAt` (haftalık değerlendirmede Claude'un denetiminden geçtiği an; onay düzenlenince `null` olur). |
| `sqlTasks` | Görev id → `attempts` ("Kontrol et" sayısı), `passedAt` (ilk doğru sonuç), `evidenceAt` (kanıt sayılan ilk doğru sonuç), `solutionViewedAt` (son "Çözümü göster" anı). Haftalık tekrar alanları (isteğe bağlı): `lastReviewAt` (son başarılı tekrar), `reviewFails` (üst üste başarısız tekrar), `suspended` (2 başarısızlıktan sonra kanıt askıda). İsteğe bağlı denetim işaretleri: `pastedPass` (kanıt geçişi büyük bir yapıştırmadan hemen sonra geldi), `fromV1` (v1 dosyasından geldi; çözüme bakılıp bakılmadığı bilinmiyor). |
| `python` | Python alıştırması id → `sqlTasks` ile aynı alanlar ve aynı kanıt kuralı (çözüm görülürse 24 saat). |
| `quiz` | Soru id → seçilen şık (`answer`, 0'dan başlar), `correct`, `at`. |
| `flashcards` | Kart id → `state`: `know` (biliyorum) veya `again` (tekrar). |
| `mock` | Mock soru id veya `cuma-<hafta>` (Cuma anlatımı) → `spokenAt`, `note` (1 satır öz not), `transcript` (yazıya dökülmüş cevap), `durationSec`, `score` (`{ structure, specificity, note, at }`: Claude'un 1–5 puanları; transkript değişince `null`). |
| `diagnostics` | Modül id → teşhis cevapları (soru sırasıyla) ve `copiedAt` (Claude'a gönderilmek üzere kopyalandığı an). |
| `reviews` | ISO hafta (`2026-W47`) → haftalık tekrar: `kind` (`sqlTasks`/`python`), `id`, `assignedAt`, `status` (`pending`, `passed`, `failed` = pes edildi, `missed` = hafta bitti), `attempts`, `doneAt`, isteğe bağlı `gaveUp`, `pasted`. |
| `program` | `"hafta-madde"` → `true`. Örn. `"3-1"` = Hafta 3'ün 2. maddesi. |

Id'ler `content/tracks/<yol>/` dosyalarındaki `id` alanlarıdır (ör. `q01` → `content/tracks/da-ae/quiz.json`).

## Kanıt (evidenced) kuralları

`content/tracks/<yol>/modules/NN-*.json` → `evidence`:

- `sql-tasks`: `ref` listesindeki tüm görevlerin `evidenceAt` değeri dolu.
- `python`: `ref` listesindeki tüm alıştırmaların `python.<id>.evidenceAt` değeri dolu.
- `all`: `parts` içindeki her koşul sağlanmalı (ör. Modül 6 = 6 Python alıştırması + manuel onay).
- `quiz`: `ref` listesindeki tüm soruların `correct` değeri `true`.
- `manual`: `manualApproval` dolu **ve** `link` geçerli bir `https://` adresi.

SQL/Python görevi `suspended: true` ise kanıt sayılmaz; modül "Tekrar gerekli" görünür.

SQL ve Python'da `evidenceAt` yalnızca şu durumda yazılır: çözüm hiç görülmedi, ya da son "Çözümü göster"den en az 24 saat sonra doğru sonuç alındı. Çözüm görülünce editör taslağı silinir ve bekleme süresince saklanmaz.

## Kanıtlı ilerleme yüzdesi

Sitedeki ana yüzde = kanıtlı modüllerin tahmini saatleri / tüm modüllerin tahmini saatleri. Saat, modülün `hours` alanındaki aralığın ortası ("12-15 saat" → 13,5). Program maddeleri, "bitirdim" beyanları ve quiz sonuçları ayrı "aktivite" satırında gösterilir; yüzdeye girmez.

## Denetim işaretleri

"İlerleme raporunu Claude'a gönder" metni, dosyanın yanında sitenin otomatik çıkardığı işaretleri de içerir. İşaretler kanıt değildir; Claude'un soru sorması için sebeptir:

- çözüm görülerek geçilen SQL görevleri (kanıt sayılmadı)
- 5 dakika içinde art arda kanıtlı geçilen 3+ SQL görevi
- büyük yapıştırmadan hemen sonra gelen kanıt geçişi
- v1 dosyasından gelen SQL geçişleri
- linksiz manuel onay (kanıt sayılmadı) ve henüz denetlenmemiş manuel onay
- kanıtsız "bitirdim" beyanı

## İçe aktarma birleştirmesi

- Bir tarafta olan anahtar ve yol korunur.
- İki tarafta da olan anahtarda `updatedAt` değeri daha yeni olan dosya kazanır.
- İstisna: SQL geçişleri silinmez (en erken `passedAt`/`evidenceAt`, en yüksek `attempts`, en geç `solutionViewedAt`).
- `weeklyNotes` birleşir; aynı not iki kez eklenmez.
- `version` 2'den büyük dosya reddedilir.

## Eski sürüm (v1) dosyaları

`version: 1` (veya `version` alanı olmayan) dosyalar otomatik dönüştürülür:

- Tüm ilerleme `tracks["da-ae"]` altına taşınır.
- SQL geçişleri kanıt olarak kalır ama `fromV1` ile işaretlenir.
- Manuel onayların notu korunur. v1'de link alanı olmadığı için **kanıt sayılmazlar**; modül sayfasından link eklenmeli.

`2026-11-19.json` bu klasördeki boş (başlangıç) örnektir.

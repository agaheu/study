# progress/ — ilerleme dosyaları

Site ilerlemeyi tarayıcıda (`localStorage`) tutar. **İlerleme → Dışa aktar** ile `YYYY-MM-DD.json` dosyası iner. Bu dosya bu klasöre commit edilir. Claude haftalık değerlendirmede en son dosyayı okur. Başka cihazda devam etmek için **İlerleme → İçe aktar** ile aynı dosya seçilir.

## Commit (telefondan da olur)

1. Sitede **İlerleme → Dışa aktar**.
2. GitHub'da repo → `progress/` → **Add file → Upload files** → dosyayı seç.
3. Mesaj: `ilerleme YYYY-MM-DD` → **Commit changes**.

## Format (version 1)

```json
{
  "version": 1,
  "exportedAt": "2026-11-19T11:00:00+03:00",
  "updatedAt": "2026-11-19T10:58:12+03:00",
  "assessment": { "temel": 2, "py": 0, "sql": 0, "excel": 0, "model": 0, "bi": 0, "stat": 0, "mds": 0, "startModule": 0, "startWeek": 1, "takenAt": "…" },
  "modules": { "0": { "status": "in-progress", "practiceDone": [0, 1], "manualApproval": null } },
  "sqlTasks": { "1": { "passedAt": "…", "attempts": 3 } },
  "quiz": { "q01": { "answer": 1, "correct": true, "at": "…" } },
  "flashcards": { "fc01": { "state": "know" } },
  "mock": { "m01": { "spokenAt": "…", "note": "…" } },
  "diagnostics": { "0": { "answers": ["…"], "copiedAt": "…" } },
  "program": { "3-1": true },
  "weeklyNotes": [{ "week": 1, "date": "2026-11-23", "note": "…" }]
}
```

| Alan | Anlamı |
|---|---|
| `version` | Format sürümü. Şu an `1`. Alan yoksa v1 kabul edilir. |
| `exportedAt` | Dosyanın dışa aktarıldığı an (yerel saat dilimiyle ISO 8601). |
| `updatedAt` | İlerlemenin son değiştiği an. İçe aktarmada çakışmayı bu çözer. |
| `assessment` | Seviye tespiti. Beceri anahtarları (`temel, py, sql, excel, model, bi, stat, mds`) 0–3 arası seviye. `startModule`/`startWeek`: **kanıt kontrolünden sonraki** başlangıç (K2). `takenAt`: sonucun hesaplandığı an. Yapılmadıysa `null`. |
| `modules` | Modül id → `status` (`not-started`, `in-progress`, `self-done`), `practiceDone` (işaretlenen uygulama maddelerinin sırası, 0'dan başlar), `manualApproval` (`{ date, note }`: Claude'un onay cümlesi; manuel kanıtlı modüller için). **`evidenced` dosyada tutulmaz**; kanıt koşulundan hesaplanır. |
| `sqlTasks` | Görev id → `passedAt` (ilk "Doğru" anı, geçmediyse `null`), `attempts` ("Kontrol et" sayısı). |
| `quiz` | Soru id → seçilen şık (`answer`, 0'dan başlar), `correct`, `at`. |
| `flashcards` | Kart id → `state`: `know` (biliyorum) veya `again` (tekrar). |
| `mock` | Mock soru id → `spokenAt` (sesli anlatım yapıldı), `note` (1 satır öz not). |
| `diagnostics` | Modül id → teşhis cevapları (soru sırasıyla) ve `copiedAt` (Claude'a gönderilmek üzere kopyalandığı an). |
| `program` | `"hafta-madde"` → `true`. Örn. `"3-1"` = Hafta 3'ün 2. maddesi. |
| `weeklyNotes` | Haftalık notlar. |

Id'ler `content/` dosyalarındaki `id` alanlarıdır (ör. `q01` → `content/quiz.json`).

## Modül "kanıtlı" (evidenced) kuralı

`content/modules/NN-*.json` → `evidence`:

- `sql-tasks`: `ref` listesindeki tüm görevlerin `sqlTasks[id].passedAt` değeri dolu.
- `quiz`: `ref` listesindeki tüm soruların `quiz[id].correct` değeri `true`.
- `manual`: `modules[id].manualApproval` dolu.

## İçe aktarma birleştirmesi

- Bir tarafta olan anahtar korunur.
- İki tarafta da olan anahtarda `updatedAt` değeri daha yeni olan dosya kazanır.
- İstisna: geçilmiş SQL görevi silinmez (en erken `passedAt`, en yüksek `attempts`).
- `weeklyNotes` birleşir; aynı not iki kez eklenmez.
- `version` 1'den büyük dosya reddedilir.

`2026-11-19.json` bu klasördeki boş (başlangıç) örnektir.

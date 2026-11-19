---
title: Piyasa araştırması (global)
skillMatrix:
  - title: Data Analyst (2.585 aktif ilan, 2026)
    variant: da
    items:
      - { label: BI / görselleştirme, value: 74 }
      - { label: SQL, value: 72 }
      - { label: Python, value: 53 }
      - { label: İstatistik / deney, value: 48 }
      - { label: Power BI, value: 40 }
      - { label: Tableau, value: 40 }
      - { label: Excel, value: 36 }
      - { label: Modern data stack, value: 26 }
    note: "Diğer örneklemler: Huntr (120 bin+ ilan): SQL %71 (zorunlu %61), Python %46, Tableau ~%33, Power BI %27. 365DataScience (1.000 LinkedIn ilanı): SQL %52,9, Python %31,2, Power BI %29, Tableau %26,2. Oranlar örnekleme göre değişiyor; **sıralama değişmiyor.**"
  - title: Data Engineer (6.877 aktif ilan, 2026)
    variant: de
    items:
      - { label: Data pipelines (ETL/ELT), value: 74 }
      - { label: SQL, value: 71 }
      - { label: Python, value: 71 }
      - { label: AWS, value: 44 }
      - { label: Data quality, value: 43 }
      - { label: Data modeling, value: 38 }
      - { label: Snowflake, value: 31 }
      - { label: Databricks, value: 29 }
      - { label: Airflow, value: 29 }
      - { label: dbt, value: 24 }
    note: "Büyük teknoloji odaklı 500+ ilanlık başka bir örneklem çok daha yüksek rakamlar veriyor (Python/SQL %94, dbt %61, Airflow/Prefect %58, Snowflake/BigQuery %54, Spark %43, Kafka %31). Fark örneklemden kaynaklanıyor: kurumsal ilanlar geniş, startup/tech ilanları modern stack ağırlıklı."
---

<p class="small">Kaynaklar: 2026 tarihli ilan analizleri (ABD, UK, Avrupa, global remote boardlar), dbt Labs 2026 raporu, hiring manager yazıları, r/dataanalysis ve r/dataengineering tartışmaları, mülakat hazırlık platformlarının loop analizleri. Tüm linkler "Kaynaklar" sekmesinde.</p>

<div class="card">

### 1. Roller: ne isteniyor, ne farklı

| Rol | Çekirdek iş | Çekirdek stack | Giriş zorluğu (remote/global) |
|---|---|---|---|
| **Data Analyst / BI Analyst** | Sorgu, dashboard, metrik tanımı, paydaşa anlatım | SQL, Excel/Sheets, Power BI veya Tableau/Looker, Python-pandas, istatistik | Orta. Entry-level doygun ama orta seviye talep var; domain bilgisi avantaj. |
| **Analytics Engineer** | Warehouse'ta dbt ile modelleme, test, dokümantasyon; BI katmanı | İleri SQL, dbt, Snowflake/BigQuery, Git, Looker/Power BI, dimensional modeling | Orta-zor. UK/EU ilanlarının çoğu 3+ yıl istiyor; SQL+dbt kanıtıyla analist geçişi yaygın. |
| **Data Engineer** | Pipeline, ingestion, orkestrasyon, veri kalitesi, cloud altyapı | Python, SQL, Airflow/Prefect, Spark, dbt, bir cloud (AWS/Azure/GCP), Docker, Kafka (streaming rollerde) | Zor. Junior ilanlar nadir; tipik giriş komşu rolden 2-3 yıl sonra. |
| **"Data Expert / Specialist"** | Tanımsız şemsiye başlık | İlana göre: BI analyst, data steward, data quality, master data | İlanı beceri listesinden sınıflandır; çoğu BI/analyst rolü. |

</div>

<div class="card">

### 2. Beceri matrisi — ilanlarda görülme oranı

[[skill-matrix]]

<div class="note info"><b>Okuma kuralı:</b> İlanlardaki 12-15 maddelik listeyi değil, "required/must have" ile işaretli ve tekrar eden 2-3 beceriyi esas al. "Preferred, nice to have, familiar with" yumuşak isteklerdir.</div>

</div>

<div class="card">

### 3. İlanlar ne diyor, işe alımcılar ne yapıyor (forum/yorum sentezi)

| İlan | Gerçekte ölçülen | Kaynak türü |
|---|---|---|
| "SQL, Python, Tableau, Power BI, Looker, Snowflake…" | Bir r/analytics hiring manager'ı: mülakatın yarısı SQL, Power BI ve Excel; canlı SQL kodlama egzersizi var. 12 aracı sormuyorlar. | Reddit / Dataquest özeti |
| "Entry-level, 2 yıl deneyim" | Gerçek entry-level rol az; rekabet yoğun. İşe alımcı dört şey arıyor: teknik yeterlilik, istatistik, analitik düşünme, iletişim. | Data Storyteller (Substack), Maven Analytics |
| "Derece şart" | Junior analistte değişken "derece" değil, "gösterilmiş çıktı". Portfolyo + canlı performans belirleyici. | CourseCareers hiring guide |
| "Junior Data Engineer" | Hiring manager'lar senior+LLM'i junior yetiştirmekten daha az riskli görüyor. Bir analiz junior DE ilanlarının %67 düştüğünü iddia ediyor (tek kaynak, doğrulanmadı). r/dataengineering: çoğu DE, SQL-merkezli rollerden birkaç yıl sonra geçiyor. | r/dataengineering Tech Lead yorumu; dev.to |
| "Remote" | Çoğu ilanda time zone kısıtı veya belirli ülke listesi var. Bir kaynak ABD ilanlarının ~%27'sinin "ghost job" olduğunu öne sürüyor (tek kaynak). | careery.pro, datadriven.io |
| "AI becerileri" | dbt Labs 2026 (n=363): pratisyenlerin %72'si günlük AI-destekli kodlama kullanıyor; %71'i AI halüsinasyonunun paydaşa ulaşmasından endişeli. Mülakatlarda "trust/validation" ağırlığı artıyor. Dice: ABD tech ilanlarının %67'si AI becerisi anıyor. | dbt Labs raporu, Interview Query |

</div>

<div class="card">

### 4. Mülakat formatı (ne test ediliyor)

<div class="two">
<div>

#### Data Analyst döngüsü

1. Recruiter screen (30 dk) — bazen sürpriz SQL sorusu
2. Teknik tur — canlı SQL (HackerRank/CoderPad) veya take-home; bazen pandas/istatistik
3. Business case — take-home (2-4 gün) veya 45 dk canlı ürün vakası. **Çoğu döngüyü bu tur belirliyor.**
4. Hiring manager + davranışsal

<p class="small">SQL akıcılığı artık "varsayılan", fark yaratan değil. Excel/Sheets take-home'larda hâlâ çıkıyor.</p>

</div>
<div>

#### Data / Analytics Engineer döngüsü

- SQL derinliği — ~%85 döngüde: window fonksiyonları, anti-join, dedup, SCD, sorgu neden yavaş
- Python — ~%70: veri işleme, dosya, hata yönetimi (LeetCode-ağırlıklı değil, Meta istisna)
- System design — ~%65: idempotent pipeline, geç gelen veri, maliyet
- Data modeling — ~%55: grain, star schema, SCD tipleri (senior'da daha ağır)
- Analytics Engineer: homework sunumu + canlı SQL + modelleme + paydaş turu

</div>
</div>

</div>

<div class="card">

### 5. Remote / global gerçekler

- **"Remote" ikili değil:** "Remote – US only", "Remote – EMEA", "within ±3h of CET", "anywhere". Türkiye'den gerçekçi hedef: EMEA/Avrupa saat dilimli, ya da "anywhere" + contractor.
- **İstihdam modeli:** Türkiye'de tüzel kişiliği olmayan şirketler EOR (Deel, Remote, Oyster, RemoFirst) veya contractor sözleşmesiyle alıyor. Contractor maliyeti şirket için düşük ($25-30/ay), bu yüzden "contractor OK" ilanlar daha açık.
- **Türkiye'den başvurulabilen ilan kaynakları:** Jobgether "remote from Turkey" filtresi (örnekte Ruby Labs, Deel EMEA, Oredata, Yassir); Working Nomads, Jobicy, RemoteOK, Himalayas, Arc, Remote First Jobs; Deel'in kendi kariyer sayfası (EMEA rollere açık).
- **Saat dilimi önerisi:** Mülakatta "4 saat günlük overlap" teklif et ve async yazılı iletişim örneği (README, analiz notu) göster. İşe alımcılar bunu özellikle değerlendiriyor.
- **Dil:** UK/EU ilanlarında "fluency in English (written and spoken)" zorunlu madde. Canlı case anlatımı İngilizce pratiği programa dahil.

#### Türkiye içi ilanlar (karşılaştırma için)

<p class="small">Kariyer.net / Techcareer örneklerinde tekrar eden istekler: ileri Excel (Pivot, Power Query), Power BI dashboard, SQL, tercihen Python, ERP (Logo vb.) veri çekme, KPI tasarımı. Global çekirdekle aynı, dozu Excel/Power BI'a kayık. Bu araç seti Türkiye'de hybrid rollere de açılır.</p>

</div>

<div class="card">

### 6. Sertifikalar — ne zaman, hangisi

| Sertifika | Sınav ücreti | Hedef rol | Not |
|---|---|---|---|
| Microsoft DP-900 Azure Data Fundamentals | ~$99 | Analyst/DE başlangıç | Microsoft Learn yolu ücretsiz. 60 dk, 700/1000. Kolay ilk kazanım. |
| Microsoft PL-300 Power BI Data Analyst | $165 | Data/BI Analyst | Microsoft ekosistemli şirketlerde en çok geçen analist sertifikası. Learn yolu ücretsiz; DataCamp track'i %50 sınav indirimi veriyor. |
| Microsoft DP-700 Fabric Data Engineer | ~$165 | DE (Azure) | DP-203'ün yerini aldığı yönünde kaynaklar var (doğrulanmadı; Microsoft sayfasından kontrol et). |
| AWS Certified Data Engineer – Associate (DEA-C01) | $150 | DE (AWS) | 65 soru / 130 dk. AWS en çok ilanda geçen cloud. 8-12 hafta hazırlık. |
| Databricks Data Engineer Associate | $200 | DE (Spark/lakehouse) | İlk denemede geçme oranı düşük bildiriliyor. Databricks Academy eğitimleri ücretsiz. |
| Snowflake SnowPro Core (COF-C03) | $175 | AE/DE (Snowflake) | "En hızlı kazanım" (3-6 hafta). DE'ye özel değil, platform okuryazarlığı. |
| Google Professional Data Engineer | $200 | DE (GCP) | En zor olanı; BigQuery, Dataflow, Pub/Sub. 10-16 hafta. |
| dbt Analytics Engineering Certification | ücretli (fiyat doğrulanmadı) | Analytics Engineer | dbt Fundamentals rozeti ücretsiz ve yeterli başlangıç. |

<div class="note">Sertifika seçimi hedef ilanların stack'inden gelir: ilanlarda hangi cloud geçiyorsa o. Önce DP-900 (ucuz, hızlı), sonra PL-300 (analist hedefi) mantıklı. DE sertifikaları portfolyo olmadan tek başına kapı açmıyor.</div>

</div>

<div class="card">

### 7. Portfolyo: işe alımcı ilk 30-47 saniyede neye bakıyor

- **3 derin proje > 10 yarım proje.** Her proje bir case study: iş sorusu → veri → yöntem → bulgu → öneri ("so what").
- README ilk okunan ve çoğu zaman tek okunan şey. Titanic/Iris/Airbnb fiyat tahmini gibi klişe projeler elenme sebebi.
- DE için: uçtan uca pipeline (ingestion → transform → load → kalite kontrolü/monitoring) tek projede. Config-driven tasarım, test, idempotency.
- Senin avantajın: **gerçek lojistik/konteyner/hasar verisi** (anonimleştirilmiş) ile klişe olmayan proje. Bunu programda capstone yaptım.

</div>

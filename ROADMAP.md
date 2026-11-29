# 🗓️ 1-Year Stress-Free Collaborative Roadmap (Nov 2026 – Nov 2027)

Welcome! **Rabi Crop Doctor (फसल मित्र)** is built as an open, community-driven agricultural AI tool. Because contributors include **farmers, agricultural statisticians, plant pathologists, translators, and web/mobile developers** working across different schedules, our **12-month roadmap** is intentionally paced around real Indian crop seasons — **no crunch, no rushed deadlines, steady async progress**.

---

## 🌱 Guiding Principles for a Stress-Free Year
- **Season-Aligned Rhythm:** Gather field insights during Rabi winter peaks (**Dec–Mar**) and refine prompts, weather-risk heuristics, UI, and regional languages comfortably during summer/monsoon months (**Apr–Sep**).
- **Small, Bite-Sized Pull Requests:** Any improvement — fixing a Hindi word, adding one farm observation row, improving a PDI chart tooltip, or tuning a fungal weather threshold — is valuable.
- **Field Usability First:** Preserve clean operation in `RabiCropDoctor.apk` (including offline IndexedDB history, offline D3.js PDI charts, and A4 print/JSON export) and pass asset parity & AI suite tests.

---

## 📅 Quarterly Milestones (Nov 2026 – Nov 2027)

| Quarter | Months | Seasonal Focus | Relaxed Target Milestone | Core Deliverables & Activities |
|:---:|:---|:---|:---|:---|
| **Q1** | **Dec 2026 – Feb 2027** | 🌾 Active Rabi Field Season | **`v1.1` — Field Feedback & Validation** | • Test live Gemini Vision scans on real smartphone leaf photos (daylight, shade, torch-lit canopy) across Wheat, Mustard, Chickpea & Potato.<br>• Field-test APK usability with farmers & KVK specialists.<br>• Collect feedback on Hindi UI clarity and camera framing. |
| **Q2** | **Mar – May 2027** | 🔍 Harvest & Post-Harvest Review | **`v1.2` — Prompt & Weather Calibration** | • Tune Gemini Vision crop pathology prompts and canonical disease IDs in `ai_vision.js` / `ai_vision.py`.<br>• Calibrate Open-Meteo dew-point, humidity & rainfall risk profiles in `weather_risk.js`.<br>• Audit real-world field survey cases (dust, nutrient stress vs rust/blight). |
| **Q3** | **Jun – Aug 2027** | 🛠️ Monsoon Build & Localization | **`v1.3` — Multi-Language & Accessibility** | • Expand UI & crop advisories to **Punjabi (ਪੰਜਾਬੀ)**, **Marathi (मराठी)**, **Gujarati (ગੁજરાતી)** & **Bengali (বাংলা)**.<br>• Add Barley, Lentil (*Masoor*), and Field Pea (*Matar*) knowledge cards.<br>• Explore Android Text-to-Speech advisory readout for low-literacy accessibility.<br>• Enhance survey export & offline field notes. |
| **Q4** | **Sep – Nov 2027** | 🚀 Pre-Sowing Pilot & Open Science | **`v2.0` — Next-Season Production Release** | • Pre-sowing regression & APK compatibility testing on budget Android devices.<br>• Publish clean regional incidence summaries & reproducibility guides.<br>• Prepare joint open-access manuscript / extension bulletin crediting all co-contributors. |

---

## 🤝 Where Co-Contributors Can Jump In Anytime

Pick **one small area** that matches your background — zero pressure to know the whole stack:

### 1. 🌾 Plant Pathologists, Agronomists & KVK Scouts
- Review EN/HI symptom descriptions and IPM/cultural recommendations in [`data/rabi_crops_knowledge.json`](data/rabi_crops_knowledge.json).
- Contribute anonymized regional disease incidence observations (`state, crop, disease, temp, RH, incidence %, PDI %`) to [`data/rabi_field_incidence_india.csv`](data/rabi_field_incidence_india.csv).
- Donate labeled field photos (`kaggle_samples/` or PR examples) for Gemini prompt regression checks.

### 2. 🗣️ Language & Farmer-UX Contributors
- Improve everyday Hindi (`हिन्दी`) readability in [`web/js/app.js`](web/js/app.js) — avoiding stiff textbook words where simpler village terminology is clearer.
- Contribute new language dictionaries (Punjabi, Marathi, Bengali, Gujarati, Bhojpuri/Awadhi audio prompts).

### 3. 🤖 Gemini Vision Prompt & Weather Epidemiology Contributors
- Improve diagnostic prompt rules and consensus logic in [`web/js/ai_vision.js`](web/js/ai_vision.js) and [`python/ai_vision.py`](python/ai_vision.py).
- Refine crop/disease fungal germination weather thresholds in [`web/js/weather_risk.js`](web/js/weather_risk.js).

### 4. 📱 Web & Android APK Contributors
- Polish responsive UI cards, print layouts (`@media print`), D3.js PDI chart interactions ([`web/js/pdi_chart.js`](web/js/pdi_chart.js)), and dark/sunlight contrast in [`web/styles/app.css`](web/styles/app.css).
- Enhance [`MainActivity.java`](android_build/src/in/iasri/rabidoctor/MainActivity.java) (torch controls, coarse location weather bridge, A4 PDF export, or edge-to-edge padding).

---

## 🧭 Progress Check-In Cadence
- **Async by Default:** All planning happens through GitHub Issues and Pull Requests — no mandatory meetings.
- **Monthly Snapshot:** At the end of each month, maintainers tag verified updates (`v1.x.y`) and refresh **Contributors** credits in [`README.md`](README.md).

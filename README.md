# 🌾 Rabi Crop Doctor (फसल मित्र - रबी)

**A Bilingual (English / हिन्दी) Google Gemini Vision AI Crop Disease Diagnostician, Local Weather Fungal-Spread Risk Engine & Field Incidence Tool for Indian Rabi Farmers — Packaged as a Signed Android APK (`RabiCropDoctor.apk`) and PWA**

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Live Web App](https://img.shields.io/badge/Live%20Web%20App-GitHub%20Pages-0EA5E9?style=flat&logo=github)](https://lunganlungpg.github.io/rabi-crop-doctor/)
[![Download Android APK](https://img.shields.io/badge/Android%20APK-v1.0.3%20(822KB)-15803D.svg)](https://github.com/lunganlungpg/rabi-crop-doctor/releases/latest)
[![Packages Guide](https://img.shields.io/badge/Packages-Python%20%7C%20R%20%7C%20npm%20%7C%20Docker-8B5CF6.svg)](PACKAGES.md)
[![CI Check](https://github.com/lunganlungpg/rabi-crop-doctor/actions/workflows/ci.yml/badge.svg)](https://github.com/lunganlungpg/rabi-crop-doctor/actions/workflows/ci.yml)
[![1-Year Roadmap](https://img.shields.io/badge/Roadmap-2026--2027%20(1%20Year)-0284C7.svg)](ROADMAP.md)
[![Co-Contributors Welcome](https://img.shields.io/badge/PRs%20%26%20Co--Contributors-Welcome-brightgreen.svg)](CONTRIBUTING.md)
[![Bilingual](https://img.shields.io/badge/Language-English%20%7C%20हिन्दी-D97706.svg)](#key-features-for-farmers)
[![AI Engine](https://img.shields.io/badge/AI-Google%20Gemini%20Vision-2563EB.svg)](#key-features-for-farmers)

---

## 📲 Installing the APK — Read First / पहले यह पढ़ें

> [!WARNING]
> **Updating from v1.0.2 or older? Uninstall the old app first.**
> The v1.0.3 APK is signed with a new key, so Android will not install it as an update over an older Rabi Crop Doctor. Uninstall the old app, then install [`RabiCropDoctor.apk`](https://github.com/lunganlungpg/rabi-crop-doctor/releases/latest).
> Uninstalling removes the saved diagnosis history, field survey and Gemini API key on the phone. Export your survey (CSV/JSON) first if you need it, and keep your API key handy to enter again.
>
> **Requires Android 7.0 (Nougat) or newer.** v1.0.3 will not install on Android 5.x or 6.x.
>
> **पुराना ऐप पहले हटाएं:** v1.0.2 या उससे पुराना फसल मित्र ऐप फोन में है तो पहले उसे अनइंस्टॉल करें, फिर नया APK इंस्टॉल करें। ऐसा करने से पुरानी जांचें, खेत सर्वे और जेमिनी API कुंजी मिट जाएगी — ज़रूरत हो तो सर्वे पहले CSV/JSON में सहेज लें और API कुंजी दोबारा डालें। **यह ऐप Android 7.0 या नए फोन पर ही चलेगा।**

---

## 🎯 Purpose & Agricultural Context

Rabi season crops across northern, central, and eastern India (**Wheat, Mustard, Chickpea, and Potato**) suffer rapid yield losses from foliar fungal, oomycete, pest, and soil-borne diseases between **December and March**:
- **Wheat (गेहूँ):** Yellow / Stripe Rust (*Puccinia striiformis*) & Brown / Leaf Rust (*Puccinia triticina*)
- **Mustard (सरसों):** Alternaria Blight (*Alternaria brassicae*) & White Rust (*Albugo candida*)
- **Chickpea (चना):** Ascochyta Blight (*Ascochyta rabiei*) & Fusarium Wilt (*Fusarium oxysporum*)
- **Potato (आलू):** Early Blight (*Alternaria solani*) & Late Blight (*Phytophthora infestans*)

**Rabi Crop Doctor** delivers multimodal **Google Gemini Vision AI** leaf diagnosis (with user-supplied API key verification, dynamic model discovery, and multi-model consensus), **real-time Open-Meteo fungal spread weather alerts**, **D3.js Field Incidence & Wheeler PDI tracking**, and offline bilingual (**English / हिन्दी**) ICAR/KVK crop advisories inside a lightweight Android APK (`RabiCropDoctor.apk`) and Progressive Web App.

---

## 📱 Key Features for Farmers (Android APK & PWA)

1. **Gemini-Only Multi-Model Vision AI (BYOK):** Paste and verify your own **Google Gemini API key** on-device, load live models dynamically (`gemini-3.8-flash`, `gemini-4-*`, `gemini-pro-latest`, `gemini-3.5-flash-lite`, or custom model IDs), and run parallel multi-model consensus checks with structured bilingual EN/HI pathology output, severity grading (`0–5`), and confidence readout.
2. **Native Camera, Gallery & Flashlight Torch:** Capture clear field leaf photos with EXIF orientation correction, native Camera2 flashlight/torch toggle for dim canopy/morning fog conditions, gallery picker, and built-in reference leaf presets.
3. **Local Weather & Fungal Spread Risk Alert:** Uses least-privilege coarse location (`ACCESS_COARSE_LOCATION`) and the Open-Meteo live/12-hour forecast API (`js/weather_risk.js`) to evaluate temperature, relative humidity, dew-point leaf wetness, and rain against crop disease epidemiology windows.
4. **Offline Diagnosis History (IndexedDB):** Stores your 10 most recent Gemini leaf diagnoses locally in IndexedDB (`js/history_store.js`) inside the dedicated **History** tab so reports can be reviewed offline anytime.
5. **Plot-Level Disease Incidence (%) & Wheeler PDI Chart (`D3.js v7`):** Log scouted leaves across a W-pattern survey to calculate:
   - $\text{Disease Incidence (\%)} = \frac{\text{Infected Leaves}}{\text{Total Leaves Inspected}} \times 100$
   - $\text{Percent Disease Index (PDI, Wheeler 1969)} = \frac{\sum \text{Grade}_{0-5}}{\text{Total Leaves} \times 5} \times 100$
   Plot historical PDI and Incidence progression against the **ETL 25% threshold** using bundled offline D3.js v7 (`js/pdi_chart.js`), export structured **JSON** survey backups, share summaries, or generate a formatted full-color **A4 Print PDF** report directly from Android.
6. **Bilingual English & हिन्दी Interface + KVK Guidelines:** Actionable IPM guidance and toll-free **Kisan Call Centre (`1800-180-1551`)** reminders.

---

## 🔬 How a Leaf Becomes an Action Plan

```mermaid
flowchart LR
    A["📷 Leaf photo<br/>camera · gallery · sample"] --> B["🤖 Gemini Vision<br/>1 or more models in parallel"]
    B --> E["⚖️ Consensus vote<br/>how many models agree"]
    E --> D["🩺 Diagnosis + 0–5 grade<br/>EN / हिन्दी"]
    F["🌦️ Open-Meteo<br/>temp · RH · dew point · 12 h peak"] --> G["🍄 Fungal spread risk"]
    D --> H["📒 Field survey<br/>Incidence % · Wheeler PDI"]
    G --> I["✅ IPM advice + KVK / 1800-180-1551"]
    H --> I
```

## 🍄 Fungus Weather Calendar / फफूंद मौसम कैलेंडर

The weather engine ([`web/js/weather_risk.js`](web/js/weather_risk.js)) raises the alarm when the air sits inside a disease's comfort zone. Here are those zones at a glance (🟧 = favourable temperature, scale 6 °C → 30 °C in 2 °C steps). If tonight is humid **and** your bar is orange, scout your field borders tomorrow morning.

| Disease / रोग | Favourable temperature | Humidity trigger | 6 °C ··· 18 °C ··· 30 °C |
|---|---|---|---|
| Wheat Yellow Rust (गेहूँ पीला रतुआ) | 7–19 °C | ≥ 75% | ⬜🟧🟧🟧🟧🟧🟧⬜⬜⬜⬜⬜⬜ |
| Wheat Brown Rust (गेहूँ भूरा रतुआ) | 15–26 °C | ≥ 75% | ⬜⬜⬜⬜⬜🟧🟧🟧🟧🟧🟧⬜⬜ |
| Potato Late Blight (आलू पछेती झुलसा) | 10–22 °C | ≥ 80% | ⬜⬜🟧🟧🟧🟧🟧🟧🟧⬜⬜⬜⬜ |
| Potato Early Blight (आलू अगेती झुलसा) | 18–30 °C | ≥ 72% | ⬜⬜⬜⬜⬜⬜🟧🟧🟧🟧🟧🟧🟧 |
| Mustard Alternaria Blight (सरसों अल्टरनेरिया झुलसा) | 12–26 °C | ≥ 75% | ⬜⬜⬜🟧🟧🟧🟧🟧🟧🟧🟧⬜⬜ |
| Mustard White Rust (सरसों सफेद रतुआ) | 10–22 °C | ≥ 78% | ⬜⬜🟧🟧🟧🟧🟧🟧🟧⬜⬜⬜⬜ |
| Chickpea Ascochyta Blight (चना एस्कोकाइटा झुलसा) | 13–25 °C | ≥ 75% | ⬜⬜⬜⬜🟧🟧🟧🟧🟧🟧⬜⬜⬜ |
| Chickpea Botrytis Gray Mold (चना बोट्राइटिस ग्रे मोल्ड) | 15–25 °C | ≥ 80% | ⬜⬜⬜⬜⬜🟧🟧🟧🟧🟧⬜⬜⬜ |

> **Rule of thumb:** RH ≥ 85% (or a 12-hour peak ≥ 88%) is risky for *every* disease above. A small gap between air temperature and dew point means wet leaves, which is when spores germinate.

---

## 📸 Real-Photo Reference & Regional Surveillance Data

### 1. Curated CC0-1.0 Wheat Sample Photos (`kaggle_samples/`)
Real field and close-up Wheat pathology sample photos from [`jawadali1045/20k-multi-class-crop-disease-images`](https://www.kaggle.com/datasets/jawadali1045/20k-multi-class-crop-disease-images) (**CC0-1.0 Public Domain**), included for testing Gemini Vision CLI and Web scans:

| Healthy Wheat | Yellow (Stripe) Rust | Brown (Leaf) Rust | Black (Stem) Rust |
|:---:|:---:|:---:|:---:|
| [<img src="kaggle_samples/wheat_healthy.jpg" width="180" alt="Healthy Wheat" />](kaggle_samples/wheat_healthy.jpg)<br>`wheat_healthy` | [<img src="kaggle_samples/wheat_yellow_rust.jpg" width="180" alt="Wheat Yellow Rust" />](kaggle_samples/wheat_yellow_rust.jpg)<br>`wheat_yellow_rust` | [<img src="kaggle_samples/wheat_brown_leaf_rust.jpg" width="180" alt="Wheat Brown Leaf Rust" />](kaggle_samples/wheat_brown_leaf_rust.jpg)<br>`wheat_brown_leaf_rust` | [<img src="kaggle_samples/wheat_black_rust.jpg" width="180" alt="Wheat Black Rust" />](kaggle_samples/wheat_black_rust.jpg)<br>`wheat_black_rust` |
| **Wheat Leaf Blight** | **Wheat Powdery Mildew** | **Wheat Scab** | **Wheat Flag Smut** |
| [<img src="kaggle_samples/wheat_leaf_blight.jpg" width="180" alt="Wheat Leaf Blight" />](kaggle_samples/wheat_leaf_blight.jpg)<br>`wheat_leaf_blight` | [<img src="kaggle_samples/wheat_powdery_mildew.jpg" width="180" alt="Wheat Powdery Mildew" />](kaggle_samples/wheat_powdery_mildew.jpg)<br>`wheat_powdery_mildew` | [<img src="kaggle_samples/wheat_scab.jpg" width="180" alt="Wheat Scab" />](kaggle_samples/wheat_scab.jpg)<br>`wheat_scab` | [<img src="kaggle_samples/wheat_flag_smut.jpg" width="180" alt="Wheat Flag Smut" />](kaggle_samples/wheat_flag_smut.jpg)<br>`wheat_flag_smut` |
| **Wheat Aphid** | **Wheat Mite** | **Wheat Stem Fly** | **Quick Try (CLI)** |
| [<img src="kaggle_samples/wheat_aphid.jpg" width="180" alt="Wheat Aphid" />](kaggle_samples/wheat_aphid.jpg)<br>`wheat_aphid` | [<img src="kaggle_samples/wheat_mite.jpg" width="180" alt="Wheat Mite" />](kaggle_samples/wheat_mite.jpg)<br>`wheat_mite` | [<img src="kaggle_samples/wheat_stem_fly.jpg" width="180" alt="Wheat Stem Fly" />](kaggle_samples/wheat_stem_fly.jpg)<br>`wheat_stem_fly` | Browse all 11 sample photos in [`kaggle_samples/`](kaggle_samples/) |

#### Get more labelled photos from Kaggle (optional)
`rabi-kaggle-sample` saves a small set of labelled photos, so you can compare Gemini's diagnosis with a known answer. It reads the dataset's index and downloads only the photos it picks, not the whole 2.5 GB archive. It needs Python 3.11 or newer.

```bash
pip install "rabi-crop-doctor[kaggle] @ git+https://github.com/lunganlungpg/rabi-crop-doctor.git"

rabi-kaggle-sample --dry-run                       # show how folders map to the app's ids, save nothing
rabi-kaggle-sample --per-class 5 --out my_sample   # 5 photos of each class
rabi-doctor my_sample/wheat_yellow_rust/<file>.jpg --crop wheat
```

- **What you get:** one folder for each class, `labels.csv` (class id, original path, train/validation split, checksum) and `source.json` (dataset, version, licence, seed). The same dataset version, `--seed` and `--per-class` give the same photos again.
- **Credentials:** the default dataset is public and needs no account. If Kaggle limits or refuses your requests, create a token at [kaggle.com/settings/api](https://www.kaggle.com/settings/api) and set it as `KAGGLE_API_TOKEN`, or save it in `~/.kaggle/access_token`. Never commit a token.
- **Crops:** the default dataset has 11 wheat classes and no mustard, chickpea or potato. In `labels.csv`, `has_app_advisory` is `False` for classes the app has no ICAR/KVK advice for, such as `wheat_scab`.
- **Other datasets:** use `--dataset owner/name`, or `--from-dir folder` for one you already unpacked. Folders of other crops are skipped. Label an unclear folder with `--map "Karnal bunt=wheat_karnal_bunt"`. Check the dataset's licence before you share its photos.
- **Labels to double-check:** the labels are the dataset author's. In the photos we looked at, `wheat_flag_smut` shows black, smutted heads (typical of loose smut; flag smut stripes the leaves) and `wheat_stem_fly` shows sawflies. Gemini may be right when it disagrees with these two.
- **Licence:** Kaggle lists the dataset as CC0, but its author collected some photos from websites and a few carry stock-photo or website watermarks. Use the samples for private testing and check a photo's origin before you publish it.
- **Limits:** a few photos per class is a spot check, not an accuracy figure.

### 2. Indian Rabi Belt Disease Incidence & Weather Triggers
Regional disease incidence (%) and Wheeler PDI metrics across major Rabi-producing states (`data/rabi_field_incidence_india.csv`):

![India Rabi Disease Incidence](plots/india_rabi_incidence_heatmap.png)

- Interactive Plotly Dashboard: [`plots/interactive_rabi_incidence.html`](plots/interactive_rabi_incidence.html)

---

## 📁 Project Architecture

```text
rabi_crop_doctor/
├── RabiCropDoctor.apk                 # Ready-to-install signed Android APK
├── PACKAGES.md                        # Access & install guide for Python, R, npm, Docker & APK
├── pyproject.toml                     # Installable Python package (rabi-crop-doctor + rabi-doctor CLI)
├── package.json & index.js            # @lunganlungpg/rabi-crop-doctor npm/Node Gemini Vision package
├── Dockerfile                         # Container image published to ghcr.io GitHub Packages
├── ROADMAP.md                         # 1-year stress-free collaborative roadmap (Nov 2026 – Nov 2027)
├── CONTRIBUTING.md                    # Friendly co-contributor guide & verification checklist
├── .github/                           # GitHub Actions CI, Pages, Release & Packages workflows
├── R-package/                         # Installable base-R epidemiological companion (rabidoctor)
├── app/                               # Android Gradle project module
├── android_build/                     # Native Java camera/torch/location/print bridge, res & WebView assets
├── build_apk.py                       # Builds APK cleanly (AAPT2 + Javac + D8 + apksigner)
├── verify_apk.py                      # Validates manifest permissions, assets, and APK signatures
├── python/
│   ├── ai_vision.py                   # Google Gemini Vision REST client & multi-model consensus
│   ├── predict_image.py               # `rabi-doctor` CLI for Gemini Vision & offline KVK advisories
│   ├── kaggle_sample.py               # Optional `rabi-kaggle-sample` CLI: small labelled photo sets from Kaggle
│   ├── disease_incidence.py           # Plot Disease Incidence (%) & Wheeler PDI epidemiological engine
│   ├── build_web_bundle.py            # Syncs web/js/rabi_data.js and R-package extdata CSVs
│   ├── generate_plots.py              # 300 DPI India Rabi epidemiological incidence plot
│   └── generate_interactive_plots.py  # Interactive Plotly incidence HTML dashboard
├── web/                               # Bilingual PWA & WebView bundle (Gemini AI, D3 PDI, Weather, History)
├── kaggle_samples/                    # Curated CC0-1.0 real Wheat sample photos for Gemini testing
├── data/                              # Bilingual ICAR/KVK knowledge JSON & India incidence dataset CSV
├── plots/                             # India Rabi epidemiological chart & Plotly HTML dashboard
└── tests/
    ├── test_ai_vision.py              # Python & JS multi-model Gemini Vision + advisory tests
    ├── test_kaggle_sample.py          # Kaggle folder mapping & sampling tests (no account needed)
    └── test_parity_and_pipeline.py    # Knowledge/incidence, Node package & web/android asset parity tests
```

---

## 🚀 Quickstart & Packages (`Python · R · Node.js · Android APK`)

Full install guides, container details, and dependency tables live in [**`PACKAGES.md`**](PACKAGES.md):

- **🐍 Python Package (`rabi_crop_doctor`):**
  ```bash
  pip install "git+https://github.com/lunganlungpg/rabi-crop-doctor.git"

  # Inspect offline bilingual ICAR/KVK advisory guidance:
  rabi-doctor --advisory wheat_yellow_rust

  # Run multi-model Gemini Vision diagnosis (requires GEMINI_API_KEY):
  rabi-doctor kaggle_samples/wheat_yellow_rust.jpg --crop wheat --ai-models gemini-3.8-flash gemini-3.5-flash-lite
  ```
- **📊 R Companion Package (`rabidoctor`, zero external CRAN dependencies):**
  ```r
  remotes::install_github("lunganlungpg/rabi-crop-doctor", subdir = "R-package")
  ```
- **🟨 Node.js / Browser Module (`@lunganlungpg/rabi-crop-doctor`):**
  Exported via [`package.json`](package.json) & [`index.js`](index.js) and published to GitHub Packages alongside our container [`Dockerfile`](Dockerfile).

### Rebuild Bundle, Android APK & Run Verification Suite
```bash
pip install -r requirements.txt

python python/build_web_bundle.py
python build_apk.py
python verify_apk.py

npm run check && npm test
python tests/test_parity_and_pipeline.py
python tests/test_ai_vision.py
python tests/test_kaggle_sample.py
```

---

## 🗓️ 1-Year Stress-Free Collaborative Roadmap (Nov 2026 – Nov 2027)

Designed for **steady, async, zero-crunch collaboration** aligned naturally with Indian Rabi crop cycles across agronomy, language, AI/epidemiology, and Android contributors — see [**`ROADMAP.md`**](ROADMAP.md) and [**`CONTRIBUTING.md`**](CONTRIBUTING.md):

| Quarter | Months | Seasonal Focus | Focus |
|:---:|:---|:---|:---|
| **Q1** | Dec 2026 – Feb 2027 | `v1.1` Field Feedback | Collect real winter Rabi smartphone photos & KVK feedback across North/Central India |
| **Q2** | Mar – May 2027 | `v1.2` Prompt & Weather Tuning | Refine Gemini Vision prompts, weather-risk thresholds & false-positive audits |
| **Q3** | Jun – Aug 2027 | `v1.3` Localization | Add Punjabi, Marathi, Gujarati & Bengali UI + Barley/Lentil/Pea + voice readout exploration |
| **Q4** | Sep – Nov 2027 | `v2.0` Open-Science Release | Pre-sowing budget-Android pilot, open incidence archive & joint co-authored manuscript |

---

## 👤 Author & Co-Contributors

<a href="https://github.com/lunganlungpg"><img src="https://github.com/lunganlungpg.png" width="64" alt="Lunganlung P. G." /></a>

- **[Lunganlung P. G.](https://github.com/lunganlungpg)** — Creator, Epidemiological Design & Android APK Maintainer (*Division of Agricultural Statistics, ICAR-IARI / ICAR-IASRI, New Delhi*)
- *Open to Co-Contributors in Agronomy, Languages, Gemini Prompt Engineering & Mobile UI!* — Add yourself via PR using [`CONTRIBUTING.md`](CONTRIBUTING.md) (`Co-authored-by:` commits automatically link your GitHub profile here).

---

## 📄 Disclaimer & License
*Rabi Crop Doctor is an open-source research and agricultural decision-support tool released under the [MIT License](LICENSE). Leaf diagnostics are generated by Google Gemini Vision AI using user-supplied API keys alongside ICAR/KVK reference guidelines; always confirm high-stakes fungicide decisions with your local Krishi Vigyan Kendra (KVK) or ICAR extension specialist.*

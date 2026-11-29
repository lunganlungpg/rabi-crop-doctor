# 📦 Packages & Dependencies Guide (`rabi-crop-doctor`)

Everything inside **Rabi Crop Doctor** is structured so researchers, agronomists, developers, and farmers can access it in their preferred environment (**Python, R, Node.js/Web, Container, or Android APK**).

---

## 1. Installable Packages Provided by This Repository

| Ecosystem | Package Name | Source / Definition | Quick Install / Usage |
|:---|:---|:---|:---|
| **Python (`pip`)** | `rabi-crop-doctor` | [`pyproject.toml`](pyproject.toml), [`python/`](python/) | `pip install "git+https://github.com/lunganlungpg/rabi-crop-doctor.git"` |
| **R (Base R)** | `rabidoctor` | [`R-package/DESCRIPTION`](R-package/DESCRIPTION), [`R-package/R/`](R-package/R/) | `remotes::install_github("lunganlungpg/rabi-crop-doctor", subdir = "R-package")` |
| **Node.js / GitHub npm** | `@lunganlungpg/rabi-crop-doctor` | [`package.json`](package.json), [`index.js`](index.js) | `npm install @lunganlungpg/rabi-crop-doctor` (GitHub Packages) |
| **Container (OCI)** | `ghcr.io/lunganlungpg/rabi-crop-doctor` | [`Dockerfile`](Dockerfile), [`.github/workflows/packages.yml`](.github/workflows/packages.yml) | `docker pull ghcr.io/lunganlungpg/rabi-crop-doctor:latest` |
| **Android APK** | `in.iasri.rabidoctor` | [`RabiCropDoctor.apk`](RabiCropDoctor.apk), [`android_build/`](android_build/) | Download from [GitHub Releases](https://github.com/lunganlungpg/rabi-crop-doctor/releases/latest). v1.0.3 needs Android 7.0+; uninstall older versions first ([details](README.md#-installing-the-apk--read-first--पहले-यह-पढ़ें)) |

---

## 2. Usage Examples by Language

### 🐍 Python Package (`rabi_crop_doctor`)
Provides Google Gemini Vision multi-model plant pathology diagnosis, bilingual ICAR/KVK crop advisories, and Wheeler PDI / regional India Rabi epidemiological summaries:

```python
from rabi_crop_doctor import (
    predict_leaf_image,
    get_crop_advisory,
    compute_field_survey_metrics,
    summarize_india_rabi_incidence,
)

# 1. Diagnose a leaf photo via Google Gemini Vision AI (uses GEMINI_API_KEY env var or api_key=)
result = predict_leaf_image("kaggle_samples/wheat_yellow_rust.jpg", crop_filter="wheat")
print(result["name_en"], result["confidence_pct"], result["severity_grade"])

# 2. Look up ICAR/KVK advisory guidance offline
advisory = get_crop_advisory("wheat_yellow_rust")
print(advisory[0]["name_hi"], advisory[0]["action_en"])

# 3. Compute Plot Disease Incidence (%) and Wheeler (1969) PDI (%)
audit = compute_field_survey_metrics([
    {"is_healthy": True, "severity_pct": 0.5, "disease": "wheat_healthy"},
    {"is_healthy": False, "severity_pct": 18.0, "disease": "wheat_yellow_rust"},
])
print(audit)

# 4. Inspect regional Indian Rabi surveillance hotspots
print(summarize_india_rabi_incidence().head())
```

**CLI Tool (installed automatically with `pip install`):**
```bash
rabi-doctor --advisory wheat_yellow_rust
rabi-doctor kaggle_samples/wheat_yellow_rust.jpg --crop wheat --ai-models gemini-3.8-flash gemini-3.5-flash-lite
```

### 📊 R Companion Package (`rabidoctor`)
Requires **zero external CRAN packages** (`R >= 4.1.0`, `stats`, `utils` only):

```r
library(rabidoctor)

# Plot Disease Incidence (%) and Wheeler's PDI (%)
survey <- compute_field_incidence(
  is_healthy   = c(TRUE, FALSE, FALSE, TRUE),
  severity_pct = c(0.5, 8.0, 40.0, 1.0),
  disease      = c("wheat_healthy", "wheat_yellow_rust", "wheat_yellow_rust", "wheat_healthy")
)

# Regional hotspots & bilingual ICAR/KVK farmer actions
hotspots <- summarize_regional_incidence("Wheat")
advisory <- get_rabi_advisory("wheat_yellow_rust", lang = "hi")
```

### 🟨 Node.js / Browser Gemini Vision (`@lunganlungpg/rabi-crop-doctor`)
Exposes multi-model Gemini Vision consensus helpers, ICAR/KVK bilingual knowledge base, and India Rabi incidence records with zero runtime dependencies:

```javascript
const rabiDoctor = require("@lunganlungpg/rabi-crop-doctor");
console.log("Default Gemini model:", rabiDoctor.DEFAULT_MODEL_ID);
console.log("Supported knowledge classes:", rabiDoctor.getClasses());
console.log("India surveillance rows:", rabiDoctor.loadIncidenceData().length);
```

---

## 3. Complete Dependency Inventory (`requirements.txt` & Runtime)

| Layer | Package / Dependency | Version / Role |
|:---|:---|:---|
| **Python Core** | `numpy`, `pandas` | `>=1.26.0`, `>=2.1.0` — India Rabi incidence tables (`rabi_field_incidence_india.csv`) & epidemiological calculations |
| **Python Assets** | `pillow` | `>=10.0.0` — PWA / Android launcher icon generation (`build_apk.py`) |
| **Python Plotting** | `matplotlib`, `plotly` | Optional (`[plots]`) — 300 DPI India incidence chart & interactive Plotly HTML dashboard |
| **R Package** | `R`, `stats`, `utils` | `>=4.1.0` — zero-external-dependency epidemiological calculations |
| **Web / PWA** | Vanilla ES6, D3.js v7, IndexedDB | Zero build-step frontend: Gemini REST client, local history (`history_store.js`), PDI charts (`pdi_chart.js`), Open-Meteo weather engine (`weather_risk.js`) |
| **Android APK** | Android SDK 35 (`minSdk 21` / `compileSdk 36`), JDK 11+ | Pure framework (`WebView`, `CameraManager` torch, `LocationManager` coarse GPS, `PrintManager` A4 PDF, `MediaStore`) |

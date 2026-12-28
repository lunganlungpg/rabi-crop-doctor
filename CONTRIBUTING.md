# 🤝 Contributing to Rabi Crop Doctor (फसल मित्र)

Thank you for helping build a free, reliable crop disease & field surveillance tool for Indian farmers! Whether you are an **agronomist, plant pathologist, farmer-scout, translator, data scientist, or Android/web developer**, you are warmly welcome here.

Our core philosophy is **calm, sustainable, long-term collaboration** over a 1-year horizon — check [`ROADMAP.md`](ROADMAP.md) to see where we are headed!

---

## 🌱 Ways to Contribute (Code & Non-Code)

| Contribution Type | What to Edit / Submit | Skills Needed |
|:---|:---|:---|
| **Agronomic Advisories & Hindi Review** | [`data/rabi_crops_knowledge.json`](data/rabi_crops_knowledge.json) | Plant pathology / Agronomy / Hindi |
| **Regional Incidence Data** | [`data/rabi_field_incidence_india.csv`](data/rabi_field_incidence_india.csv) | Agricultural statistics / KVK survey data |
| **New Translations** | `UI_TEXT` inside [`web/js/app.js`](web/js/app.js) | Regional Indian languages |
| **Gemini Vision & Weather Risk** | [`web/js/ai_vision.js`](web/js/ai_vision.js), [`python/ai_vision.py`](python/ai_vision.py), [`web/js/weather_risk.js`](web/js/weather_risk.js) | JS / Python / Plant Epidemiology |
| **Farmer Web UI & Android APK** | [`web/`](web/), [`android_build/`](android_build/) | HTML/CSS/JS, D3.js, or Android Java |

---

## 📷 Contributing Field Photos

Real winter leaf photos of Wheat, Mustard, Chickpea, and Potato help us check the app against field conditions:

1. Share only photos you took or have permission to contribute, with the field owner's consent. Keep people, names, and phone numbers out of the picture.
2. Add a photo only when a qualified reviewer has confirmed the diagnosis. If it is uncertain, open an issue instead.
3. Put it in the matching folder, for example `data/custom/wheat_yellow_rust/`. The folder names and photo rules are in [`data/custom/README.md`](data/custom/README.md).
4. Remove location and other metadata, and check the photos (CI runs the same check):
   ```bash
   python python/field_photo_intake.py --strip-metadata
   ```
5. In the pull request, mention the lighting and the broad state or region, never the exact location.

---

## 🔀 Simple Co-Contributor Git Workflow

1. **Fork or Create a Feature Branch** from `main`:
   ```bash
   git checkout -b feat/your-topic
   # Useful prefixes: feat/, fix/, data/, i18n/, docs/
   ```
2. **Make Small, Focused Changes.**
3. **Sync & Verify Locally Before Opening a PR:**
   - **Check Python tests & asset parity:**
     ```bash
     python tests/test_parity_and_pipeline.py
     python tests/test_ai_vision.py
     python tests/test_field_photo_intake.py
     ```
   - **If you updated knowledge JSON (`data/`) or sample assets:**
     Rebuild the synced WebView data bundle and R CSVs first:
     ```bash
     python python/build_web_bundle.py
     ```
   - **Check JS syntax and npm exports:**
     ```bash
     npm run check && npm test
     ```
   - *(Optional if rebuilding Android APK)*:
     ```bash
     python build_apk.py && python verify_apk.py
     ```
4. **Open a Pull Request** targeting `main` and fill out the brief PR checklist.

---

## 🏅 Pairing & Co-Authorship Credit

If multiple contributors pair on field surveys, dataset curation, translation, or code, please credit everyone directly in the commit message so GitHub shows all contributors automatically:

```bash
git commit -m "feat(i18n): add Punjabi crop symptom cards

Co-authored-by: Collaborator Name <email@example.com>"
```

*(Never rush — even small typo fixes, new sample leaf photos, or single advisory clarifications make the tool safer and clearer for farmers!)*

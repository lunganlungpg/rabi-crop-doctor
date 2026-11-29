"""
build_web_bundle.py
-------------------
Packages bilingual ICAR/KVK crop knowledge base, India Rabi regional incidence
surveillance data, and sample leaf references into a WebView-safe JS bundle
(`web/js/rabi_data.js`), and synchronizes R package CSV assets.
"""

from __future__ import annotations

import base64
import json
import os
import pandas as pd


def _load_existing_samples(js_out: str) -> list[dict]:
    """Preserve existing embedded demo samples from rabi_data.js if present."""
    if not os.path.exists(js_out):
        return []
    raw = open(js_out, "r", encoding="utf-8").read().strip()
    prefix = "window.RABI_BUNDLE = "
    if not raw.startswith(prefix):
        return []
    body = raw[len(prefix) :].rstrip(";")
    try:
        parsed = json.loads(body)
        return parsed.get("samples", []) if isinstance(parsed, dict) else []
    except Exception:
        return []


def build_bundle() -> None:
    base_dir = os.path.dirname(os.path.abspath(__file__))
    root_dir = os.path.abspath(os.path.join(base_dir, ".."))

    with open(os.path.join(root_dir, "data", "rabi_crops_knowledge.json"), "r", encoding="utf-8") as f:
        knowledge_json = json.load(f)

    inc_df = pd.read_csv(os.path.join(root_dir, "data", "rabi_field_incidence_india.csv"))
    incidence_records = inc_df.to_dict(orient="records")

    js_out = os.path.join(root_dir, "web", "js", "rabi_data.js")
    samples = _load_existing_samples(js_out)
    if not samples:
        kaggle_dir = os.path.join(root_dir, "kaggle_samples")
        if os.path.isdir(kaggle_dir):
            for fname in sorted(os.listdir(kaggle_dir)):
                if fname.lower().endswith((".jpg", ".jpeg", ".png")):
                    with open(os.path.join(kaggle_dir, fname), "rb") as img_f:
                        b64 = base64.b64encode(img_f.read()).decode("ascii")
                    cid = os.path.splitext(fname)[0]
                    samples.append({
                        "id": cid,
                        "crop": cid.split("_")[0],
                        "data_url": f"data:image/jpeg;base64,{b64}",
                    })

    payload = {
        "knowledge": knowledge_json,
        "incidence_india": incidence_records,
        "samples": samples,
    }

    os.makedirs(os.path.dirname(js_out), exist_ok=True)
    with open(js_out, "w", encoding="utf-8") as f:
        f.write("window.RABI_BUNDLE = ")
        json.dump(payload, f, separators=(",", ":"), ensure_ascii=False)
        f.write(";\n")

    kb_size = os.path.getsize(js_out) / 1024.0
    print(f"Built WebView data bundle -> {js_out} ({kb_size:.1f} KB)")

    # Keep R companion package data in inst/extdata synchronized with single source of truth
    r_extdata = os.path.join(root_dir, "R-package", "inst", "extdata")
    os.makedirs(r_extdata, exist_ok=True)
    inc_df.to_csv(os.path.join(r_extdata, "rabi_field_incidence_india.csv"), index=False)

    adv_rows = []
    for cls in knowledge_json["classes"]:
        adv_rows.append({
            "id": cls["id"],
            "crop": cls["crop"],
            "is_healthy": cls["is_healthy"],
            "name_en": cls["name_en"],
            "name_hi": cls["name_hi"],
            "pathogen": cls["pathogen"],
            "etl_pct": cls["etl_pct"],
            "peak_months": cls["peak_months"],
            "weather_trigger_en": cls["weather_trigger_en"],
            "weather_trigger_hi": cls["weather_trigger_hi"],
            "symptoms_en": cls["symptoms_en"],
            "symptoms_hi": cls["symptoms_hi"],
            "action_en": " | ".join(cls["action_en"]),
            "action_hi": " | ".join(cls["action_hi"]),
        })
    pd.DataFrame(adv_rows).to_csv(os.path.join(r_extdata, "rabi_classes_advisory.csv"), index=False)
    print(f"Synchronized R package CSV assets -> {r_extdata}")


if __name__ == "__main__":
    build_bundle()

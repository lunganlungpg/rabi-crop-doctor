"""
test_parity_and_pipeline.py
---------------------------
End-to-end verification suite checking:
1. ICAR/KVK crop knowledge base & India Rabi incidence CSV integrity.
2. Field Disease Incidence (%) & Wheeler PDI math accuracy.
3. Node.js npm entrypoint (`index.js`) Gemini AI, knowledge & incidence exports.
4. Web (`web/`) and Android (`android_build/assets/`) byte-for-byte parity.
"""

from __future__ import annotations

import hashlib
import json
import os
import subprocess
import sys

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.abspath(os.path.join(BASE_DIR, ".."))
sys.path.insert(0, os.path.join(ROOT_DIR, "python"))

from disease_incidence import compute_field_survey_metrics, summarize_india_rabi_incidence


def _dir_hashes(base_dir: str) -> dict[str, str]:
    hashes: dict[str, str] = {}
    for root, _, files in os.walk(base_dir):
        for fname in files:
            full = os.path.join(root, fname)
            rel = os.path.relpath(full, base_dir).replace(os.sep, "/")
            with open(full, "rb") as f:
                hashes[rel] = hashlib.sha256(f.read()).hexdigest()
    return hashes


def test_pipeline() -> None:
    print("1. Checking ICAR/KVK crop knowledge base & incidence data...")
    with open(os.path.join(ROOT_DIR, "data", "rabi_crops_knowledge.json"), "r", encoding="utf-8") as f:
        kb = json.load(f)
    classes = kb.get("classes", [])
    assert len(classes) == 12
    assert len(kb.get("crops", [])) == 4

    inc_df = summarize_india_rabi_incidence()
    assert len(inc_df) >= 14
    print(f"   -> Knowledge classes: {len(classes)} | Crops: 4 | Incidence rows: {len(inc_df)}")

    print("2. Verifying Disease Incidence & Wheeler PDI Math...")
    survey = compute_field_survey_metrics([
        {"is_healthy": True, "severity_pct": 0.5, "disease": "wheat_healthy"},
        {"is_healthy": False, "severity_pct": 8.0, "disease": "wheat_yellow_rust"},
        {"is_healthy": False, "severity_pct": 40.0, "disease": "wheat_yellow_rust"},
        {"is_healthy": True, "severity_pct": 1.0, "disease": "wheat_healthy"},
    ])
    # 2/4 infected = 50% incidence; grades = 0, 1, 3, 0 => sum=4 / (4*5=20) = 20.0% PDI
    assert survey["disease_incidence_pct"] == 50.0
    assert survey["pdi_pct"] == 20.0
    print(f"   -> Incidence: {survey['disease_incidence_pct']}% | PDI: {survey['pdi_pct']}% (PASSED)")

    print("3. Verifying Node.js package (index.js) Gemini AI & ICAR knowledge exports...")
    node_pkg_script = r"""
const pkg = require(process.argv[1]);
const classes = pkg.getClasses();
const incidence = pkg.loadIncidenceData();
if (!Array.isArray(classes) || classes.length !== 12) {
  throw new Error('Expected 12 knowledge classes, got ' + classes.length);
}
if (!Array.isArray(incidence) || incidence.length < 14) {
  throw new Error('Expected incidence rows, got ' + incidence.length);
}
if (typeof pkg.analyzeLeafMultiModel !== 'function' || typeof pkg.listAvailableModels !== 'function') {
  throw new Error('Missing Gemini AI exports on index.js');
}
console.log(JSON.stringify({ classes: classes.length, incidenceRows: incidence.length, defaultModel: pkg.DEFAULT_MODEL_ID }));
"""
    pkg_proc = subprocess.run(
        ["node", "-e", node_pkg_script, os.path.join(ROOT_DIR, "index.js")],
        capture_output=True,
        text=True,
        check=True,
    )
    pkg_out = json.loads(pkg_proc.stdout)
    assert pkg_out["classes"] == 12
    print(f"   -> Node Package Exports: {pkg_out} [PASSED]")

    print("4. Verifying web/ <-> android_build/assets/ byte-for-byte parity...")
    web_h = _dir_hashes(os.path.join(ROOT_DIR, "web"))
    assets_h = _dir_hashes(os.path.join(ROOT_DIR, "android_build", "assets"))
    assert web_h == assets_h, f"web/ vs android_build/assets/ mismatch: {set(web_h) ^ set(assets_h)}"
    print(f"   -> Synced asset count: {len(web_h)} [PASSED]")
    print("\nALL GEMINI AI, NODE PKG, EPIDEMIOLOGY & ASSET PARITY TESTS PASSED!")


if __name__ == "__main__":
    test_pipeline()

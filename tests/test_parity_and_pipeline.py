"""
test_parity_and_pipeline.py
---------------------------
End-to-end verification suite checking:
1. Dataset integrity & class balance (1,440 samples, 12 classes).
2. Python feature-extraction & sklearn vs pure-NumPy JSON fallback parity across all 12 classes.
3. Field Disease Incidence (%) & Wheeler PDI math accuracy.
4. Node.js npm entrypoint (`index.js`) Gemini AI & ICAR knowledge exports.
"""

from __future__ import annotations

import json
import os
import pickle
import subprocess
import sys
import numpy as np
from PIL import Image

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.abspath(os.path.join(BASE_DIR, ".."))
sys.path.insert(0, os.path.join(ROOT_DIR, "python"))

from feature_extractor import extract_features_and_diagnostics
from disease_incidence import compute_field_survey_metrics
from generate_rabi_dataset import CLASSES
from predict_image import _predict_mlp_json, _predict_rf_json, _predict_svm_json


def test_pipeline() -> None:
    print("1. Checking trained bundle & dataset artifacts...")
    with open(os.path.join(ROOT_DIR, "models", "trained_models.pkl"), "rb") as f:
        pkl_bundle = pickle.load(f)
    with open(os.path.join(ROOT_DIR, "models", "evaluation_metrics.json"), "r", encoding="utf-8") as f:
        eval_metrics = json.load(f)
    with open(os.path.join(ROOT_DIR, "models", "android_models.json"), "r", encoding="utf-8") as f:
        jbundle = json.load(f)

    assert eval_metrics["dataset"]["total_samples"] == 1440
    assert len(eval_metrics["dataset"]["classes"]) == 12
    ens_acc = eval_metrics["models"]["hybrid_ensemble"]["test_accuracy"]
    assert ens_acc >= 0.85, f"Unexpected low ensemble accuracy: {ens_acc}"
    print(f"   -> Dataset: 1440 samples | Ensemble Test Accuracy: {ens_acc*100:.2f}%")

    print("2. Checking Python sklearn vs Pure-NumPy JSON Inference Parity across 12 classes...")
    mean = np.asarray(jbundle["scaler"]["mean"], dtype=np.float64)
    scale = np.asarray(jbundle["scaler"]["scale"], dtype=np.float64)
    max_prob_diff = {k: 0.0 for k in ["ann_mlp", "ann_deep", "random_forest", "svm_rbf"]}

    for cls_name in CLASSES:
        sample_path = os.path.join(ROOT_DIR, "dataset_samples", f"{cls_name}_sample_1.png")
        with Image.open(sample_path) as img:
            img_128 = img.convert("RGBA").resize((128, 128), Image.Resampling.BILINEAR)
            rgb_arr = np.asarray(img_128, dtype=np.uint8)[:, :, :3]

        py_diag = extract_features_and_diagnostics(rgb_arr)
        assert py_diag["leaf_detected"], f"Leaf not detected for {cls_name}"

        py_x_s = pkl_bundle["scaler"].transform(py_diag["features"].reshape(1, -1))
        xs_json = (py_diag["features"] - mean) / scale
        assert float(np.max(np.abs(py_x_s[0] - xs_json))) < 1e-4

        json_probs = {
            "ann_mlp": _predict_mlp_json(xs_json, jbundle["ann_mlp"]),
            "ann_deep": _predict_mlp_json(xs_json, jbundle["ann_deep"]),
            "random_forest": _predict_rf_json(xs_json, jbundle["random_forest"], len(CLASSES)),
            "svm_rbf": _predict_svm_json(xs_json, jbundle["svm_rbf"], len(CLASSES)),
        }
        for k, jp in json_probs.items():
            sp = pkl_bundle["models"][k].predict_proba(py_x_s)[0]
            p_diff = float(np.max(np.abs(sp - jp)))
            max_prob_diff[k] = max(max_prob_diff[k], p_diff)
            assert p_diff < 2e-2, f"JSON fallback mismatch on {cls_name} ({k}): {p_diff}"

    for k, d in max_prob_diff.items():
        print(f"   -> Max {k:<16} sklearn-vs-JSON diff: {d:.2e}")

    print("3. Verifying Disease Incidence & Wheeler PDI Math...")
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

    print("4. Verifying Node.js package (index.js) Gemini AI & ICAR knowledge exports...")
    node_pkg_script = r"""
const pkg = require(process.argv[1]);
const classes = pkg.getClasses();
const incidence = pkg.loadIncidenceData();
if (!Array.isArray(classes) || classes.length !== 12) {
  throw new Error('Expected 12 knowledge classes, got ' + classes.length);
}
if (!Array.isArray(incidence) || incidence.length < 10) {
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
    print("\nALL PYTHON, JSON FALLBACK, NODE PKG & EPIDEMIOLOGY TESTS PASSED!")


if __name__ == "__main__":
    test_pipeline()

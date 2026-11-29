"""
predict_image.py
----------------
CLI and library entrypoint for diagnosing Rabi crop leaf images exclusively
with Google Gemini Vision AI (multi-model consensus) and querying bilingual
ICAR/KVK Rabi crop advisories.
"""

from __future__ import annotations

import argparse
import json
import os
from typing import Any, Dict, List

try:
    from ._paths import resolve_asset_path
    from .ai_vision import analyze_leaf_multi_model, list_available_models
except ImportError:
    from _paths import resolve_asset_path
    from ai_vision import analyze_leaf_multi_model, list_available_models


def load_knowledge_base() -> Dict[str, Any]:
    """Load the bilingual (EN/HI) ICAR/KVK Rabi crops knowledge JSON."""
    kb_path = resolve_asset_path("data", "rabi_crops_knowledge.json")
    with open(kb_path, "r", encoding="utf-8") as f:
        return json.load(f)


def get_crop_advisory(class_id: str | None = None, crop: str | None = None) -> List[Dict[str, Any]]:
    """Return matching ICAR/KVK condition advisory records from the knowledge base."""
    kb = load_knowledge_base()
    classes = kb.get("classes", [])
    if class_id:
        cid = class_id.strip().lower()
        return [c for c in classes if c.get("id", "").lower() == cid]
    if crop and crop.strip().lower() != "all":
        cname = crop.strip().lower()
        return [c for c in classes if c.get("crop", "").lower() == cname]
    return classes


def predict_leaf_image(
    image_path: str,
    crop_filter: str | None = None,
    *,
    use_ai: bool = True,
    api_key: str | None = None,
    ai_models: List[str] | None = None,
    ai_only: bool = True,
) -> Dict[str, Any]:
    """
    Diagnose a crop leaf photo via Google Gemini Vision multi-model AI consensus.

    Parameters
    ----------
    image_path : str
        Path to a crop leaf photo (.png, .jpg, .webp).
    crop_filter : str | None
        Optional known crop ('wheat', 'mustard', 'chickpea', or 'potato').
    api_key : str | None
        Gemini API key (defaults to GEMINI_API_KEY env var).
    ai_models : list of str | None
        One or more Gemini model IDs to run in parallel for consensus results.
    """
    _ = (use_ai, ai_only)  # Retained for keyword compatibility; Gemini Vision is always used.
    resolved_key = (api_key if api_key is not None else os.environ.get("GEMINI_API_KEY", "")).strip()
    if not resolved_key:
        raise ValueError("Gemini API key is required. Pass --api-key or set GEMINI_API_KEY.")

    kb = load_knowledge_base()
    known_ids = [c["id"] for c in kb.get("classes", [])]
    ai_outcome = analyze_leaf_multi_model(
        image_path=image_path,
        api_key=resolved_key,
        models=ai_models,
        crop_hint=crop_filter,
        known_classes=known_ids,
    )
    cons = ai_outcome.get("consensus")
    if not cons:
        errs = "; ".join(
            f"{r['model_id']}: {r.get('error', 'failed')}"
            for r in ai_outcome.get("results", [])
            if not r.get("ok")
        )
        raise RuntimeError(f"Gemini Vision diagnosis failed: {errs or 'All selected AI models failed.'}")

    return {
        "source": "gemini_ai_consensus",
        "leaf_detected": bool(cons["is_plant_leaf"]),
        "image": image_path,
        "detected_crop": cons["detected_crop"],
        "predicted_class": cons["canonical_class_id"],
        "name_en": cons["diagnosis_en"],
        "name_hi": cons["diagnosis_hi"],
        "pathogen": cons["pathogen"],
        "confidence_pct": cons["confidence_pct"],
        "estimated_severity_pct": cons["estimated_severity_pct"],
        "severity_grade": cons["severity_grade"],
        "agreement": f"{cons['agreement_count']}/{cons['total_models_succeeded']}",
        "symptoms_en": cons["symptoms_en"],
        "symptoms_hi": cons["symptoms_hi"],
        "reasoning_en": cons["reasoning_en"],
        "advisory_en": cons["action_en"],
        "advisory_hi": cons["action_hi"],
        "ai_models": ai_outcome["results"],
    }


def cli_main() -> None:
    """Entrypoint for the installed `rabi-doctor` CLI console script."""
    parser = argparse.ArgumentParser(
        description="Diagnose a Rabi crop leaf photo using Google Gemini Vision AI or inspect ICAR/KVK advisories."
    )
    parser.add_argument("image", nargs="?", default=None, help="Path to leaf image (.png/.jpg/.webp)")
    parser.add_argument(
        "--crop",
        default=None,
        help="Optional crop hint or filter: wheat, mustard, chickpea, potato",
    )
    parser.add_argument(
        "--advisory",
        nargs="?",
        const="all",
        default=None,
        help="Print ICAR/KVK crop advisory JSON (pass a condition id like 'wheat_yellow_rust' or omit value for crop/all) and exit.",
    )
    parser.add_argument(
        "--ai",
        action="store_true",
        help="Deprecated compatibility flag (Gemini Vision AI is always enabled).",
    )
    parser.add_argument(
        "--ai-models",
        nargs="+",
        default=None,
        help="One or more Gemini model IDs (e.g. --ai-models gemini-3.8-flash gemini-3.5-flash-lite).",
    )
    parser.add_argument(
        "--api-key",
        default=None,
        help="Gemini API key (defaults to GEMINI_API_KEY environment variable).",
    )
    parser.add_argument(
        "--ai-only",
        action="store_true",
        help="Deprecated compatibility flag (Gemini Vision AI is always used).",
    )
    parser.add_argument(
        "--list-ai-models",
        action="store_true",
        help="List Gemini models available for the supplied API key and exit.",
    )
    args = parser.parse_args()

    if args.list_ai_models:
        key = args.api_key or os.environ.get("GEMINI_API_KEY") or ""
        print(json.dumps(list_available_models(key), indent=2, ensure_ascii=False))
        return

    if args.advisory is not None:
        cid = None if args.advisory == "all" else args.advisory
        rows = get_crop_advisory(class_id=cid, crop=args.crop)
        print(json.dumps({"count": len(rows), "classes": rows}, indent=2, ensure_ascii=False))
        return

    if not args.image:
        parser.error("image path is required unless --advisory or --list-ai-models is specified")

    res = predict_leaf_image(
        args.image,
        crop_filter=args.crop,
        api_key=args.api_key,
        ai_models=args.ai_models,
    )
    print(json.dumps(res, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    cli_main()

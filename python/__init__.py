"""
rabi_crop_doctor
================

Bilingual (English/Hindi) Python toolkit for Google Gemini Vision AI crop disease
diagnosis, ICAR/KVK Rabi crop advisories, and plot-level disease incidence /
Wheeler PDI surveillance.

Public API
----------
- predict_leaf_image(image_path, crop_filter=None, api_key=None, ai_models=None)
- get_crop_advisory(class_id=None, crop=None)
- analyze_leaf_multi_model(...)
- list_available_models(api_key)
- compute_field_survey_metrics(observations, max_scale=5)
- severity_to_grade(severity_pct)
- summarize_india_rabi_incidence(csv_path=None)
"""

from __future__ import annotations

from .ai_vision import analyze_leaf_multi_model, list_available_models
from .disease_incidence import (
    compute_field_survey_metrics,
    severity_to_grade,
    summarize_india_rabi_incidence,
)
from .predict_image import get_crop_advisory, load_knowledge_base, predict_leaf_image

__version__ = "1.0.3"

__all__ = [
    "__version__",
    "analyze_leaf_multi_model",
    "compute_field_survey_metrics",
    "get_crop_advisory",
    "list_available_models",
    "load_knowledge_base",
    "predict_leaf_image",
    "severity_to_grade",
    "summarize_india_rabi_incidence",
]

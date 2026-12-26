"""
disease_incidence.py
--------------------
Epidemiological calculator for Indian Rabi Crop Disease Incidence (%)
and Wheeler's Percent Disease Index (PDI) with agro-climatic ETL alerts.
"""

from __future__ import annotations

from typing import Dict, List
import pandas as pd

try:
    from ._paths import resolve_asset_path
except ImportError:
    from _paths import resolve_asset_path


def severity_to_grade(severity_pct: float) -> int:
    """
    Convert foliar lesion area percentage (0-100) into the standard 0-5 botanical scale:
    0 = <=2%, 1 = <=10%, 2 = <=25%, 3 = <=50%, 4 = <=75%, 5 = >75%.
    """
    if not 0.0 <= severity_pct <= 100.0:  # also catches a missing value (NaN)
        raise ValueError(f"severity must be a percentage from 0 to 100, got {severity_pct}")
    if severity_pct <= 2.0:
        return 0
    if severity_pct <= 10.0:
        return 1
    if severity_pct <= 25.0:
        return 2
    if severity_pct <= 50.0:
        return 3
    if severity_pct <= 75.0:
        return 4
    return 5


def _read_healthy(value: object) -> bool | None:
    """True, False, or None if the leaf was not judged. CSV files give text."""
    if isinstance(value, str):
        text = value.strip().lower()
        if text in ("true", "t", "yes", "y", "1", "healthy"):
            return True
        if text in ("false", "f", "no", "n", "0", "diseased", "infected"):
            return False
        if text in ("", "na", "nan", "none"):
            return None
        raise ValueError(f"is_healthy must be true or false, got {value!r}")
    return None if value is None or value != value else bool(value)


def _read_severity(value: object) -> float | None:
    """Lesion area in percent, or None if it was not measured."""
    if value is None or (isinstance(value, str) and value.strip().lower() in ("", "na", "nan", "none")):
        return None
    number = float(value)
    return None if number != number else number


def compute_field_survey_metrics(
    observations: List[Dict[str, object]], max_scale: int = 5
) -> Dict[str, object]:
    """
    Calculate Plot Disease Incidence (%) and Wheeler (1969) Percent Disease Index (PDI).

    Formulae
    --------
    - Disease Incidence (%) = (Infected Leaves / Total Leaves Inspected) * 100
    - Wheeler PDI (%)       = (Sum of Numerical Ratings / (Total Leaves * Max Scale)) * 100

    Parameters
    ----------
    observations : list of dict
        Each observation must include 'is_healthy' (bool), 'severity_pct' (float),
        and 'disease' (str).
    max_scale : int
        Maximum severity rating scale grade. The grades of `severity_to_grade` run from
        0 to 5, so no other value fits.

    Missing values
    --------------
    A leaf without a verdict ('is_healthy' missing) is left out of everything and
    counted in 'not_judged'. A diseased leaf without a severity counts for the
    incidence, but not for the PDI and the mean severity ('without_severity').
    """
    if max_scale != 5:
        raise ValueError("the grades run from 0 to 5, so max_scale must be 5")
    judged = [
        (healthy, obs) for obs in observations
        if (healthy := _read_healthy(obs.get("is_healthy"))) is not None
    ]
    not_judged = len(observations) - len(judged)
    n_total = len(judged)
    if n_total == 0:
        return {
            "total_inspected": 0,
            "infected_count": 0,
            "disease_incidence_pct": 0.0,
            "pdi_pct": 0.0,
            "mean_severity_pct": 0.0,
            "risk_level": "No Data",
            "disease_counts": {},
            "not_judged": not_judged,
            "without_severity": 0,
        }

    infected = 0
    rated = 0
    rating_sum = 0
    severity_sum = 0.0
    disease_counts: Dict[str, int] = {}

    for is_healthy, obs in judged:
        sev = _read_severity(obs.get("severity_pct"))
        disease = str(obs.get("disease", "Unknown"))
        disease_counts[disease] = disease_counts.get(disease, 0) + 1

        # Floor non-healthy leaves at Grade 1 so trace infections contribute to PDI
        if not is_healthy:
            infected += 1
            if sev is None:
                continue
            severity_to_grade(sev)  # refuses values outside 0 to 100
            grade = severity_to_grade(max(sev, 2.5))
        else:
            grade = 0
            sev = 0.0

        rated += 1
        rating_sum += grade
        severity_sum += sev

    incidence_pct = (infected / n_total) * 100.0
    # Without any severity the PDI is unknown, not zero
    pdi_pct = (rating_sum / (rated * max_scale)) * 100.0 if rated else float("nan")
    mean_sev = severity_sum / rated if rated else float("nan")

    # Align plot warning thresholds with general Indian KVK Economic Threshold Levels (ETL)
    if incidence_pct == 0.0:
        risk_level = "Healthy / Safe"
    elif incidence_pct < 10.0 and pdi_pct < 8.0:
        risk_level = "Low Watch (Monitor Borders)"
    elif incidence_pct < 25.0:
        risk_level = "Moderate / Near ETL — Verify with KVK"
    else:
        risk_level = "High Alert / Exceeds ETL — Prompt Action Needed"

    return {
        "total_inspected": n_total,
        "infected_count": infected,
        "disease_incidence_pct": round(incidence_pct, 2),
        "pdi_pct": round(pdi_pct, 2),
        "mean_severity_pct": round(mean_sev, 2),
        "risk_level": risk_level,
        "disease_counts": disease_counts,
        "not_judged": not_judged,
        "without_severity": n_total - rated,
    }


def summarize_india_rabi_incidence(csv_path: str | None = None) -> pd.DataFrame:
    """Load regional Indian Rabi disease incidence survey records and rank by composite risk."""
    if csv_path is None:
        csv_path = resolve_asset_path("data", "rabi_field_incidence_india.csv")
    df = pd.read_csv(csv_path)
    # Composite index weights incidence frequency slightly higher than foliar severity
    df["risk_index"] = (df["disease_incidence_pct"] * 0.6 + df["mean_pdi_pct"] * 0.4).round(2)
    return df.sort_values("risk_index", ascending=False).reset_index(drop=True)


if __name__ == "__main__":
    summary = summarize_india_rabi_incidence()
    print("=== India Rabi Disease Incidence Hotspot Summary ===")
    print(
        summary[
            ["state", "crop", "disease", "peak_month", "disease_incidence_pct", "mean_pdi_pct", "etl_status"]
        ].to_string(index=False)
    )

    sample_plot = [
        {"is_healthy": True, "severity_pct": 1.2, "disease": "wheat_healthy"},
        {"is_healthy": True, "severity_pct": 0.8, "disease": "wheat_healthy"},
        {"is_healthy": False, "severity_pct": 18.5, "disease": "wheat_yellow_rust"},
        {"is_healthy": False, "severity_pct": 32.0, "disease": "wheat_yellow_rust"},
        {"is_healthy": True, "severity_pct": 1.5, "disease": "wheat_healthy"},
    ]
    print("\n=== Sample 5-Leaf Field Audit ===")
    print(compute_field_survey_metrics(sample_plot))

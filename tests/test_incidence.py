"""Missing values and text from CSV files in the field survey metrics."""

import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "python"))

from disease_incidence import compute_field_survey_metrics, severity_to_grade

RUST = "wheat_yellow_rust"


def leaf(healthy, severity):
    return {"is_healthy": healthy, "severity_pct": severity, "disease": RUST}


def refused(action):
    try:
        action()
    except ValueError:
        return True
    return False


def test_text_from_a_csv_file_means_what_it_says():
    """bool("False") is True, so a diseased leaf was once reported as healthy."""
    text = compute_field_survey_metrics([leaf("False", "40"), leaf("TRUE", "0")])
    real = compute_field_survey_metrics([leaf(False, 40.0), leaf(True, 0.0)])
    assert text == real
    assert real["disease_incidence_pct"] == 50.0 and real["pdi_pct"] == 30.0


def test_missing_severity_is_not_the_worst_grade():
    for missing in (None, "", "NA", float("nan")):
        out = compute_field_survey_metrics([leaf(False, 5.0), leaf(False, missing)])
        assert out["disease_incidence_pct"] == 100.0
        assert out["pdi_pct"] == 20.0  # grade 1 of 5, from the one measured leaf
        assert out["mean_severity_pct"] == 5.0 and out["without_severity"] == 1
    only = compute_field_survey_metrics([leaf(False, None)])
    assert math.isnan(only["pdi_pct"]) and only["risk_level"].startswith("High")


def test_leaves_without_a_verdict_are_left_out():
    out = compute_field_survey_metrics([leaf(False, 5.0), leaf(True, 0.0), leaf(None, 80.0), leaf("", 80.0)])
    assert out["total_inspected"] == 2 and out["not_judged"] == 2
    assert out["disease_incidence_pct"] == 50.0
    assert compute_field_survey_metrics([leaf(None, 3.0)])["risk_level"] == "No Data"


def test_impossible_values_are_refused():
    assert refused(lambda: severity_to_grade(float("nan")))
    assert refused(lambda: compute_field_survey_metrics([leaf(False, 140.0)]))
    assert refused(lambda: compute_field_survey_metrics([leaf(False, -3.0)]))
    assert refused(lambda: compute_field_survey_metrics([leaf("perhaps", 3.0)]))
    assert refused(lambda: compute_field_survey_metrics([leaf(False, 3.0)], max_scale=9))


if __name__ == "__main__":
    for name, test in list(globals().items()):
        if name.startswith("test_"):
            test()
            print(f"{name}: PASSED")

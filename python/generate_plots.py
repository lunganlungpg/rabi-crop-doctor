"""
generate_plots.py
-----------------
Generates the publication-ready (300 DPI) regional India Rabi disease
incidence and Wheeler PDI surveillance figure from `data/rabi_field_incidence_india.csv`.
"""

from __future__ import annotations

import os
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd


def make_rabi_incidence_plot(root_dir: str, plots_dir: str) -> None:
    inc_df = pd.read_csv(os.path.join(root_dir, "data", "rabi_field_incidence_india.csv"))
    inc_df["tag"] = inc_df["state"] + " — " + inc_df["crop"] + " (" + inc_df["disease"] + ")"
    inc_df = inc_df.sort_values("disease_incidence_pct", ascending=True)

    fig, ax = plt.subplots(figsize=(11.5, 6.2), dpi=300)
    y = np.arange(len(inc_df))
    h = 0.38

    ax.barh(y + h / 2, inc_df["disease_incidence_pct"], height=h, color="#D97706", label="Disease Incidence (%)")
    ax.barh(y - h / 2, inc_df["mean_pdi_pct"], height=h, color="#15803D", label="Wheeler PDI Severity (%)")
    ax.axvline(10.0, color="#DC2626", linestyle="--", linewidth=1.3, label="General ETL Alert Line (10%)")

    ax.set_yticks(y)
    ax.set_yticklabels(inc_df["tag"], fontsize=8.5, fontweight="bold")
    ax.set_xlabel("Percentage (%)", fontsize=10, fontweight="bold")
    ax.set_title("Indian Rabi Belt Surveillance: Regional Disease Incidence & Severity (PDI)", fontsize=12, fontweight="bold")
    ax.legend(loc="lower right", fontsize=8.5)
    ax.grid(axis="x", linestyle="--", alpha=0.35)
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)

    plt.tight_layout()
    out = os.path.join(plots_dir, "india_rabi_incidence_heatmap.png")
    fig.savefig(out, dpi=300)
    plt.close(fig)
    print(f"Saved {out}")


def main() -> None:
    base_dir = os.path.dirname(os.path.abspath(__file__))
    root_dir = os.path.abspath(os.path.join(base_dir, ".."))
    plots_dir = os.path.join(root_dir, "plots")
    os.makedirs(plots_dir, exist_ok=True)

    make_rabi_incidence_plot(root_dir, plots_dir)
    print("India Rabi epidemiological incidence plot generated successfully.")


if __name__ == "__main__":
    main()

"""
generate_interactive_plots.py
-----------------------------
Builds the standalone interactive Plotly HTML dashboard for exploring
regional Indian Rabi crop disease incidence vs agro-climatic temperature/humidity triggers.
"""

from __future__ import annotations

import os
import pandas as pd
import plotly.graph_objects as go
from plotly.subplots import make_subplots


def build_incidence_dashboard(csv_path: str, out_path: str) -> None:
    df = pd.read_csv(csv_path)
    fig = make_subplots(
        rows=1,
        cols=2,
        subplot_titles=(
            "Regional Rabi Disease Incidence (%) & PDI Severity (%)",
            "Agro-Climatic Trigger Space (Temp vs Humidity, Bubble = Incidence %)",
        ),
        horizontal_spacing=0.12,
    )

    labels = df["state"] + " | " + df["crop"] + " (" + df["disease"] + ")"
    fig.add_trace(
        go.Bar(x=labels, y=df["disease_incidence_pct"], name="Incidence (%)", marker_color="#D97706"),
        row=1,
        col=1,
    )
    fig.add_trace(
        go.Bar(x=labels, y=df["mean_pdi_pct"], name="PDI Severity (%)", marker_color="#15803D"),
        row=1,
        col=1,
    )

    fig.add_trace(
        go.Scatter(
            x=df["mean_temp_c"],
            y=df["mean_rh_pct"],
            mode="markers+text",
            text=df["crop"] + " (" + df["state"].str[:2] + ")",
            textposition="top center",
            marker=dict(
                size=df["disease_incidence_pct"] * 1.15,
                color=df["mean_pdi_pct"],
                colorscale="YlOrRd",
                showscale=True,
                colorbar=dict(title="PDI %"),
            ),
            customdata=df[["state", "crop", "disease", "peak_month", "disease_incidence_pct", "etl_status"]],
            hovertemplate=(
                "<b>%{customdata[0]} — %{customdata[1]}</b><br>"
                "Disease: %{customdata[2]} (Peak: %{customdata[3]})<br>"
                "Incidence: %{customdata[4]}% | Status: %{customdata[5]}<extra></extra>"
            ),
            name="Hotspots",
        ),
        row=1,
        col=2,
    )

    fig.update_xaxes(title_text="Temperature (°C)", row=1, col=2)
    fig.update_yaxes(title_text="Relative Humidity (%)", row=1, col=2)
    fig.update_layout(
        title="India Rabi Crop Disease Incidence & Agro-Climatic Risk Explorer",
        height=600,
        template="plotly_white",
        barmode="group",
    )
    fig.write_html(out_path, include_plotlyjs="cdn")
    print(f"Saved {out_path}")


def main() -> None:
    base_dir = os.path.dirname(os.path.abspath(__file__))
    root_dir = os.path.abspath(os.path.join(base_dir, ".."))
    plots_dir = os.path.join(root_dir, "plots")
    os.makedirs(plots_dir, exist_ok=True)

    build_incidence_dashboard(
        os.path.join(root_dir, "data", "rabi_field_incidence_india.csv"),
        os.path.join(plots_dir, "interactive_rabi_incidence.html"),
    )


if __name__ == "__main__":
    main()

"""Create SHAP-based model explanations for the deployed Random Forest demand model."""

from __future__ import annotations

import json
from pathlib import Path

import pandas as pd
import joblib
import shap
from matplotlib import pyplot as plt


PROJECT_ROOT = Path(__file__).resolve().parent.parent
ML_DIR = Path(__file__).resolve().parent
RESULTS_DIR = ML_DIR / "results"
GRAPHS_DIR = RESULTS_DIR / "graphs"


def load_data(project_root: Path) -> tuple[pd.DataFrame, pd.Series, pd.Series, list[str]]:
    ml_ready_path = project_root / "retail_demand_ml_ready.csv"
    raw_path = project_root / "sales_data.csv"
    df_ml = pd.read_csv(ml_ready_path)
    raw_dates = pd.read_csv(raw_path, usecols=["Date"])
    raw_dates["Date"] = pd.to_datetime(raw_dates["Date"])

    if len(df_ml) != len(raw_dates):
        raise ValueError("ML-ready dataset and raw date series are not aligned.")

    if not raw_dates["Date"].is_monotonic_increasing:
        sort_idx = raw_dates["Date"].argsort()
        raw_dates = raw_dates.iloc[sort_idx].reset_index(drop=True)
        df_ml = df_ml.iloc[sort_idx].reset_index(drop=True)

    for column_name in ["Units Sold", "Units Ordered", "Date"]:
        if column_name in df_ml.columns:
            df_ml = df_ml.drop(columns=[column_name], errors="ignore")

    split_idx = int(len(df_ml) * 0.80)
    test_df = df_ml.iloc[split_idx:].copy().reset_index(drop=True)
    test_dates = raw_dates.iloc[split_idx:].reset_index(drop=True)
    y_test = test_df["Demand"]
    X_test = test_df.drop(columns=["Demand"])

    with (project_root / "ml" / "models" / "feature_schema.json").open("r", encoding="utf-8") as handle:
        feature_names = json.load(handle)["feature_names"]

    return X_test, y_test, test_dates, feature_names


def save_shap_values(
    shap_values: shap.Explanation, feature_names: list[str], output_path: Path
) -> None:
    values = shap_values.values

    if values.ndim == 3:
        flat_values = values.reshape(values.shape[0], -1)
    else:
        flat_values = values

    shap_df = pd.DataFrame(flat_values, columns=feature_names)
    shap_df.to_csv(output_path, index=False)


def plot_shap_summary(shap_values: shap.Explanation, output_path: Path) -> None:
    shap.plots.beeswarm(shap_values, max_display=20, show=False)
    plt.tight_layout()
    plt.savefig(output_path, dpi=300)
    plt.close()


def plot_shap_feature_importance(
    shap_values: shap.Explanation, output_path: Path
) -> None:
    shap.plots.bar(shap_values, max_display=20, show=False)
    plt.tight_layout()
    plt.savefig(output_path, dpi=300)
    plt.close()


def plot_shap_waterfall_sample(
    shap_values: shap.Explanation, sample_index: int, output_path: Path
) -> None:
    if sample_index < 0 or sample_index >= len(shap_values):
        raise IndexError(
            f"Sample index {sample_index} is out of bounds for "
            f"test set size {len(shap_values)}."
        )
    shap.plots.waterfall(shap_values[sample_index], show=False)
    plt.tight_layout()
    plt.savefig(output_path, dpi=300)
    plt.close()


def main() -> None:
    RESULTS_DIR.mkdir(parents=True, exist_ok=True)
    GRAPHS_DIR.mkdir(parents=True, exist_ok=True)

    model_path = ML_DIR / "models" / "random_forest_demand_model.pkl"
    if not model_path.exists():
        raise FileNotFoundError(f"Random Forest model artifact not found at: {model_path}")

    model = joblib.load(model_path)

    X_test, _, _, feature_names = load_data(PROJECT_ROOT)
    X_test = X_test.loc[:, feature_names]

    # Exact SHAP is expensive for this forest, so keep offline artifacts to a small,
    # deterministic test subset while using real contributions from the trained model.
    selected_rows = min(10, len(X_test))
    if selected_rows == 0:
        raise ValueError("The chronological test set contains no rows to explain.")
    X_explain = X_test.iloc[:selected_rows].copy().reset_index(drop=True)
    sample_index = min(5, selected_rows - 1)

    explainer = shap.TreeExplainer(model)
    shap_values = explainer(X_explain)

    save_shap_values(
        shap_values, feature_names, RESULTS_DIR / "shap_values.csv"
    )
    plot_shap_summary(shap_values, GRAPHS_DIR / "shap_summary.png")
    plot_shap_feature_importance(
        shap_values, GRAPHS_DIR / "shap_feature_importance.png"
    )
    plot_shap_waterfall_sample(
        shap_values, sample_index, GRAPHS_DIR / "shap_waterfall_sample.png"
    )

    print(f"Saved SHAP values to: {RESULTS_DIR / 'shap_values.csv'}")
    print(f"Saved SHAP summary plot to: {GRAPHS_DIR / 'shap_summary.png'}")
    print(f"Saved SHAP feature importance plot to: {GRAPHS_DIR / 'shap_feature_importance.png'}")
    print(f"Saved waterfall sample plot to: {GRAPHS_DIR / 'shap_waterfall_sample.png'}")
    print(f"Deterministic SHAP subset size: {len(X_explain)} rows")
    print(f"Deterministic waterfall sample index: {sample_index}")


if __name__ == "__main__":
    main()

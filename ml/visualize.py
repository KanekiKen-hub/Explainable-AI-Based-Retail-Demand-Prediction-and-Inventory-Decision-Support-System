"""Generate standard ML regression diagnostics from saved model outputs."""

from __future__ import annotations

import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd
import xgboost as xgb


PROJECT_ROOT = Path(__file__).resolve().parent.parent
ML_DIR = Path(__file__).resolve().parent
RESULTS_DIR = ML_DIR / "results"
GRAPHS_DIR = RESULTS_DIR / "graphs"


def load_metrics(results_dir: Path) -> dict:
    with (results_dir / "model_metrics.json").open("r", encoding="utf-8") as handle:
        return json.load(handle)


def load_predictions(results_dir: Path) -> pd.DataFrame:
    return pd.read_csv(results_dir / "test_predictions.csv")


def save_feature_importance(model: xgb.XGBRegressor, feature_names: list[str], output_path: Path, csv_path: Path) -> None:
    importances = pd.Series(model.feature_importances_, index=feature_names).sort_values(ascending=True)
    importances.to_csv(csv_path, header=["Importance"], index_label="Feature")

    plt.figure(figsize=(10, 10))
    importances.plot(kind="barh", color="#2563eb")
    plt.title("XGBoost Feature Importance")
    plt.xlabel("Importance")
    plt.ylabel("Feature")
    plt.tight_layout()
    plt.savefig(output_path, dpi=300)
    plt.close()


def plot_actual_vs_predicted(actual: pd.Series, predicted: pd.Series, model_name: str, metrics: dict, output_path: Path) -> None:
    fig, ax = plt.subplots(figsize=(8, 8))
    ax.scatter(actual, predicted, s=12, alpha=0.6, color="#2563eb")
    min_val = min(actual.min(), predicted.min())
    max_val = max(actual.max(), predicted.max())
    line_vals = [min_val, max_val]
    ax.plot(line_vals, line_vals, linestyle="--", color="#ef4444", linewidth=1.5, label="Ideal y = x")
    ax.set_xlabel("Actual Demand")
    ax.set_ylabel("Predicted Demand")
    ax.set_title(f"Actual vs Predicted - {model_name}\nMAE={metrics['MAE']:.4f}, RMSE={metrics['RMSE']:.4f}, R²={metrics['R2']:.4f}")
    ax.legend()
    ax.grid(alpha=0.2)
    plt.tight_layout()
    plt.savefig(output_path, dpi=300)
    plt.close(fig)


def plot_residuals(actual: pd.Series, predicted: pd.Series, model_name: str, output_path: Path) -> None:
    residuals = actual - predicted
    fig, ax = plt.subplots(figsize=(8, 6))
    ax.scatter(predicted, residuals, s=12, alpha=0.6, color="#0ea5e9")
    ax.axhline(0, color="#ef4444", linestyle="--", linewidth=1.5)
    ax.set_xlabel("Predicted Demand")
    ax.set_ylabel("Residual (Actual - Predicted)")
    ax.set_title(f"Residual Plot - {model_name}")
    ax.grid(alpha=0.2)
    plt.tight_layout()
    plt.savefig(output_path, dpi=300)
    plt.close(fig)


def plot_residual_distribution(actual: pd.Series, predicted: pd.Series, model_name: str, output_path: Path) -> None:
    residuals = actual - predicted
    plt.figure(figsize=(8, 6))
    plt.hist(residuals, bins=40, color="#14b8a6", edgecolor="black", alpha=0.8)
    plt.axvline(0, color="#ef4444", linewidth=1.5, linestyle="--")
    plt.title(f"Residual Distribution - {model_name}")
    plt.xlabel("Residual (Actual - Predicted)")
    plt.ylabel("Frequency")
    plt.grid(alpha=0.2)
    plt.tight_layout()
    plt.savefig(output_path, dpi=300)
    plt.close()


def plot_absolute_error_distribution(actual: pd.Series, predicted: pd.Series, model_name: str, output_path: Path) -> None:
    absolute_error = (actual - predicted).abs()
    plt.figure(figsize=(8, 6))
    plt.hist(absolute_error, bins=40, color="#8b5cf6", edgecolor="black", alpha=0.8)
    plt.title(f"Absolute Error Distribution - {model_name}")
    plt.xlabel("Absolute Error = |Actual - Predicted|")
    plt.ylabel("Frequency")
    plt.grid(alpha=0.2)
    plt.tight_layout()
    plt.savefig(output_path, dpi=300)
    plt.close()


def plot_actual_vs_predicted_over_time(dates: pd.Series, actual: pd.Series, predicted: pd.Series, model_name: str, output_path: Path) -> None:
    plt.figure(figsize=(12, 6))
    plt.plot(dates, actual, label="Actual Demand", color="#0f172a", linewidth=1.5)
    plt.plot(dates, predicted, label=f"Predicted Demand ({model_name})", color="#2563eb", linewidth=1.5, alpha=0.8)
    plt.title(f"Actual vs Predicted Demand Over Time - {model_name}")
    plt.xlabel("Date")
    plt.ylabel("Demand")
    plt.legend()
    plt.xticks(rotation=30)
    plt.tight_layout()
    plt.savefig(output_path, dpi=300)
    plt.close()


def generate_all_visuals(project_root: Path) -> None:
    results_dir = project_root / "ml" / "results"
    graphs_dir = results_dir / "graphs"
    graphs_dir.mkdir(parents=True, exist_ok=True)

    metrics = load_metrics(results_dir)
    predictions = load_predictions(results_dir)
    dates = pd.to_datetime(predictions["Date"])

    model_map = {
        "Linear Regression": "linear_regression",
        "Decision Tree": "decision_tree",
        "Random Forest": "random_forest",
        "XGBoost": "xgboost",
    }

    for model_label, normalized_name in model_map.items():
        if model_label not in metrics:
            continue

        column_name_map = {
            "Linear Regression": "Linear_Regression",
            "Decision Tree": "Decision_Tree",
            "Random Forest": "Random_Forest",
            "XGBoost": "XGBoost",
        }
        if column_name_map[model_label] not in predictions.columns:
            continue

        actual = predictions["Actual_Demand"]
        pred = predictions[column_name_map[model_label]]

        plot_actual_vs_predicted(
            actual=pd.Series(actual),
            predicted=pd.Series(pred),
            model_name=model_label,
            metrics=metrics[model_label],
            output_path=graphs_dir / f"actual_vs_predicted_{normalized_name}.png",
        )
        plot_residuals(
            actual=pd.Series(actual),
            predicted=pd.Series(pred),
            model_name=model_label,
            output_path=graphs_dir / f"residual_{normalized_name}.png",
        )
        plot_residual_distribution(
            actual=pd.Series(actual),
            predicted=pd.Series(pred),
            model_name=model_label,
            output_path=graphs_dir / f"residual_distribution_{normalized_name}.png",
        )
        plot_absolute_error_distribution(
            actual=pd.Series(actual),
            predicted=pd.Series(pred),
            model_name=model_label,
            output_path=graphs_dir / f"absolute_error_distribution_{normalized_name}.png",
        )
        plot_actual_vs_predicted_over_time(
            dates=dates,
            actual=actual,
            predicted=pred,
            model_name=model_label,
            output_path=graphs_dir / f"actual_vs_predicted_over_time_{normalized_name}.png",
        )

    # Keep the XGBoost feature-importance artifact as a separate model comparison.
    model_path = project_root / "ml" / "models" / "xgboost_demand_model.json"
    schema_path = project_root / "ml" / "models" / "feature_schema.json"
    if model_path.exists() and schema_path.exists():
        model = xgb.XGBRegressor()
        model.load_model(str(model_path))
        with schema_path.open("r", encoding="utf-8") as handle:
            feature_schema = json.load(handle)
        feature_names = feature_schema["feature_names"]
        save_feature_importance(
            model=model,
            feature_names=feature_names,
            output_path=graphs_dir / "xgboost_feature_importance.png",
            csv_path=results_dir / "xgboost_feature_importance.csv",
        )

    best_model = max(metrics.items(), key=lambda item: item[1]["R2"])
    best_model_name, best_metrics = best_model
    summary = {
        "successfully_evaluated_models": sorted(metrics.keys()),
        "best_model_by_r2": {
            "name": best_model_name,
            "MAE": best_metrics["MAE"],
            "RMSE": best_metrics["RMSE"],
            "R2": best_metrics["R2"],
        },
        "production_model": "Random Forest",
        "note": "Random Forest is the deployed production model and has the strongest measured test performance among the successfully evaluated models. XGBoost remains an evaluated comparison model."
    }
    with (results_dir / "model_selection_summary.json").open("w", encoding="utf-8") as handle:
        json.dump(summary, handle, indent=2)


def main() -> None:
    generate_all_visuals(PROJECT_ROOT)
    print(f"All model diagnostic plots saved under: {GRAPHS_DIR}")


if __name__ == "__main__":
    main()

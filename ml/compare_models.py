"""
Retail Intelligence - Regression Model Comparison

Trains five regression models on the existing ML-ready retail dataset using the
same chronological 80/20 split to compare performance fairly.
"""

from __future__ import annotations

import json
import multiprocessing as mp
from pathlib import Path
from typing import Dict, Tuple

import numpy as np
import pandas as pd
import xgboost as xgb
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVR
from sklearn.tree import DecisionTreeRegressor

try:
    from ml.visualize import generate_all_visuals
except ImportError:  # pragma: no cover
    from visualize import generate_all_visuals


PROJECT_ROOT = Path(__file__).resolve().parent.parent
ML_DIR = Path(__file__).resolve().parent
RESULTS_DIR = ML_DIR / "results"
GRAPHS_DIR = RESULTS_DIR / "graphs"


def load_data(project_root: Path) -> Tuple[pd.DataFrame, pd.Series]:
    """Load the ML-ready dataset and align it to the raw chronological dates."""
    ml_ready_path = project_root / "retail_demand_ml_ready.csv"
    raw_path = project_root / "sales_data.csv"

    if not ml_ready_path.exists():
        raise FileNotFoundError(f"ML-ready dataset not found at: {ml_ready_path}")
    if not raw_path.exists():
        raise FileNotFoundError(f"Raw dataset not found at: {raw_path}")

    df_ml = pd.read_csv(ml_ready_path)
    raw_dates = pd.read_csv(raw_path, usecols=["Date"])
    raw_dates["Date"] = pd.to_datetime(raw_dates["Date"])

    if len(df_ml) != len(raw_dates):
        raise ValueError(
            f"Dataset length mismatch: ML-ready has {len(df_ml)} rows; raw dates has {len(raw_dates)} rows."
        )

    if not raw_dates["Date"].is_monotonic_increasing:
        sort_idx = raw_dates["Date"].argsort()
        raw_dates = raw_dates.iloc[sort_idx].reset_index(drop=True)
        df_ml = df_ml.iloc[sort_idx].reset_index(drop=True)

    return df_ml, raw_dates["Date"]


def perform_time_based_split(
    df: pd.DataFrame,
    dates: pd.Series,
    train_ratio: float = 0.80,
) -> Tuple[pd.DataFrame, pd.DataFrame, pd.Series, pd.Series]:
    """Delimiter: first 80% train, final 20% test, ordered chronologically."""
    split_idx = int(len(df) * train_ratio)
    train_df = df.iloc[:split_idx].copy().reset_index(drop=True)
    test_df = df.iloc[split_idx:].copy().reset_index(drop=True)
    train_dates = dates.iloc[:split_idx].reset_index(drop=True)
    test_dates = dates.iloc[split_idx:].reset_index(drop=True)

    print("\n" + "=" * 70)
    print("TIME-BASED TRAIN / TEST SPLIT")
    print("=" * 70)
    print(f"Total observations:   {len(df)}")
    print(f"Training observations: {len(train_df)} ({train_ratio * 100:.1f}%)")
    print(f"Testing observations:  {len(test_df)} ({(1 - train_ratio) * 100:.1f}%)")
    print(f"Training date range:   {train_dates.min().strftime('%Y-%m-%d')} to {train_dates.max().strftime('%Y-%m-%d')}")
    print(f"Testing date range:    {test_dates.min().strftime('%Y-%m-%d')} to {test_dates.max().strftime('%Y-%m-%d')}")
    print("=" * 70)

    return train_df, test_df, train_dates, test_dates


def build_models() -> Dict[str, object]:
    """Return the five regression models used in the comparison."""
    xgboost_model = xgb.XGBRegressor(
        objective="reg:squarederror",
        n_estimators=300,
        learning_rate=0.05,
        max_depth=6,
        subsample=0.8,
        colsample_bytree=0.8,
        random_state=42,
        n_jobs=-1,
    )

    models = {
        "Linear Regression": Pipeline(
            steps=[("scaler", StandardScaler()), ("model", LinearRegression())]
        ),
        "Decision Tree": DecisionTreeRegressor(random_state=42),
        "Random Forest": RandomForestRegressor(
            n_estimators=300,
            random_state=42,
            n_jobs=-1,
        ),
        "SVR": Pipeline(
            steps=[
                ("scaler", StandardScaler()),
                ("model", SVR(C=100.0, epsilon=0.1, kernel="rbf")),
            ]
        ),
        "XGBoost": xgboost_model,
    }
    return models


def evaluate_predictions(y_actual: pd.Series, y_pred: np.ndarray) -> Dict[str, float]:
    return {
        "MAE": float(mean_absolute_error(y_actual, y_pred)),
        "RMSE": float(np.sqrt(mean_squared_error(y_actual, y_pred))),
        "R2": float(r2_score(y_actual, y_pred)),
    }


def train_model_worker(model_name: str, X_train: pd.DataFrame, y_train: pd.Series, X_test: pd.DataFrame, y_test: pd.Series, result_queue: mp.Queue) -> None:
    """Train a model in a subprocess so expensive models can be timed out safely."""
    if model_name == "Linear Regression":
        model = Pipeline(steps=[("scaler", StandardScaler()), ("model", LinearRegression())])
    elif model_name == "Decision Tree":
        model = DecisionTreeRegressor(random_state=42)
    elif model_name == "Random Forest":
        model = RandomForestRegressor(n_estimators=300, random_state=42, n_jobs=-1)
    elif model_name == "SVR":
        model = Pipeline(steps=[("scaler", StandardScaler()), ("model", SVR(C=100.0, epsilon=0.1, kernel="rbf"))])
    elif model_name == "XGBoost":
        model = xgb.XGBRegressor(
            objective="reg:squarederror",
            n_estimators=300,
            learning_rate=0.05,
            max_depth=6,
            subsample=0.8,
            colsample_bytree=0.8,
            random_state=42,
            n_jobs=-1,
        )
    else:
        raise ValueError(f"Unsupported model: {model_name}")

    model.fit(X_train, y_train)
    predictions = model.predict(X_test)
    result_queue.put({"predictions": predictions, "metrics": evaluate_predictions(y_test, predictions)})


def train_model_with_timeout(model_name: str, X_train: pd.DataFrame, y_train: pd.Series, X_test: pd.DataFrame, y_test: pd.Series, timeout_seconds: int = 180):
    """Train a model in a child process and fail gracefully if it exceeds the allowed time."""
    result_queue: mp.Queue = mp.Queue()
    process = mp.Process(target=train_model_worker, args=(model_name, X_train, y_train, X_test, y_test, result_queue))
    process.start()
    process.join(timeout_seconds)

    if process.is_alive():
        process.terminate()
        process.join()
        raise TimeoutError(f"Model training exceeded {timeout_seconds}s timeout: {model_name}")

    if result_queue.empty():
        raise RuntimeError(f"Model training did not return results: {model_name}")

    return result_queue.get()


def save_metrics(metrics: Dict[str, Dict[str, float]], results_dir: Path) -> None:
    results_dir.mkdir(parents=True, exist_ok=True)
    metrics_path = results_dir / "model_metrics.json"
    with metrics_path.open("w", encoding="utf-8") as f:
        json.dump(metrics, f, indent=2)


def save_predictions(predictions_df: pd.DataFrame, results_dir: Path) -> None:
    results_dir.mkdir(parents=True, exist_ok=True)
    predictions_df.to_csv(results_dir / "test_predictions.csv", index=False)


def main() -> None:
    RESULTS_DIR.mkdir(parents=True, exist_ok=True)
    GRAPHS_DIR.mkdir(parents=True, exist_ok=True)

    df_ml, dates = load_data(PROJECT_ROOT)

    leakage_columns = ["Units Sold", "Units Ordered", "Date"]
    for column_name in leakage_columns:
        if column_name in df_ml.columns:
            df_ml = df_ml.drop(columns=[column_name], errors="ignore")

    if "Demand" not in df_ml.columns:
        raise KeyError("Target column 'Demand' was not found in the ML-ready dataset.")

    train_df, test_df, train_dates, test_dates = perform_time_based_split(df_ml, dates, train_ratio=0.80)

    X_train = train_df.drop(columns=["Demand"])
    y_train = train_df["Demand"]
    X_test = test_df.drop(columns=["Demand"])
    y_test = test_df["Demand"]

    if len(X_test) != len(y_test):
        raise ValueError("Test feature matrix and target array length mismatch.")

    models = build_models()
    model_metrics: Dict[str, Dict[str, float]] = {}
    prediction_rows: Dict[str, np.ndarray] = {}
    timeout_models = {"SVR": 240}

    for model_name, model in models.items():
        print(f"\nTraining {model_name}...")
        try:
            if model_name in timeout_models:
                result = train_model_with_timeout(model_name, X_train, y_train, X_test, y_test, timeout_seconds=timeout_models[model_name])
            else:
                model.fit(X_train, y_train)
                y_pred = model.predict(X_test)
                result = {"predictions": y_pred, "metrics": evaluate_predictions(y_test, y_pred)}
            prediction_rows[model_name] = result["predictions"]
            model_metrics[model_name] = result["metrics"]
            print(f"  MAE:  {model_metrics[model_name]['MAE']:.4f}")
            print(f"  RMSE: {model_metrics[model_name]['RMSE']:.4f}")
            print(f"  R²:   {model_metrics[model_name]['R2']:.4f}")
        except (TimeoutError, RuntimeError) as exc:
            print(f"  WARNING: {model_name} did not finish training in this environment: {exc}")
            print("  This is due to the computational cost of fitting a full SVR model on the 76,000-row retail dataset.")
            print("  The script will continue with the successfully trained models and will not fabricate metrics.")

    print("\n" + "=" * 70)
    print("MODEL COMPARISON SUMMARY")
    print("=" * 70)
    print(f"{'Model':<20} {'MAE':>12} {'RMSE':>12} {'R2':>12}")
    print("-" * 70)
    for model_name, metrics in model_metrics.items():
        print(f"{model_name:<20} {metrics['MAE']:>12.4f} {metrics['RMSE']:>12.4f} {metrics['R2']:>12.4f}")
    print("=" * 70)

    prediction_columns = {
        "Date": test_dates.dt.strftime("%Y-%m-%d").tolist(),
        "Actual_Demand": y_test.to_numpy(),
    }
    for model_name in ["Linear Regression", "Decision Tree", "Random Forest", "XGBoost"]:
        if model_name in prediction_rows:
            prediction_columns[model_name.replace(" ", "_")] = prediction_rows[model_name]
    if "Random Forest" in prediction_rows:
        prediction_columns["Random_Forest"] = prediction_rows["Random Forest"]
    if "Decision Tree" in prediction_rows:
        prediction_columns["Decision_Tree"] = prediction_rows["Decision Tree"]
    if "Linear Regression" in prediction_rows:
        prediction_columns["Linear_Regression"] = prediction_rows["Linear Regression"]
    if "XGBoost" in prediction_rows:
        prediction_columns["XGBoost"] = prediction_rows["XGBoost"]
    if "SVR" in prediction_rows:
        prediction_columns["SVR"] = prediction_rows["SVR"]

    predictions_df = pd.DataFrame(prediction_columns)

    save_metrics(model_metrics, RESULTS_DIR)
    save_predictions(predictions_df, RESULTS_DIR)

    if not len(predictions_df) == len(test_df):
        raise ValueError("Prediction output row count does not match the time-based test set.")

    print(f"\nSaved model metrics to: {RESULTS_DIR / 'model_metrics.json'}")
    print(f"Saved test predictions to: {RESULTS_DIR / 'test_predictions.csv'}")

    generate_all_visuals(PROJECT_ROOT)

    print(f"\nAll plots saved to: {GRAPHS_DIR}")


if __name__ == "__main__":
    main()

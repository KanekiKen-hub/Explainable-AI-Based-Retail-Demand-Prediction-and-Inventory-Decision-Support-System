"""
Retail Intelligence - Demand Prediction Model Training
Explainable AI-Based Retail Demand Prediction & Inventory Decision Support System

This script trains a production Random Forest regression model to predict retail demand
using a strict time-based train/test split.
"""

import json
from pathlib import Path

import joblib
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, root_mean_squared_error, r2_score


def load_data(project_root: Path):
    """
    Loads the ML-ready dataset and verifies chronological ordering against raw sales_data.csv.
    """
    ml_ready_path = project_root / "retail_demand_ml_ready.csv"
    raw_path = project_root / "sales_data.csv"

    if not ml_ready_path.exists():
        raise FileNotFoundError(f"ML-ready dataset not found at: {ml_ready_path}")
    if not raw_path.exists():
        raise FileNotFoundError(f"Raw dataset not found at: {raw_path}")

    print(f"Loading ML-ready dataset from: {ml_ready_path.name}...")
    df_ml = pd.read_csv(ml_ready_path)

    print(f"Loading Date column from: {raw_path.name} to verify chronological ordering...")
    raw_dates = pd.read_csv(raw_path, usecols=["Date"])
    raw_dates["Date"] = pd.to_datetime(raw_dates["Date"])

    if not raw_dates["Date"].is_monotonic_increasing:
        print("Sorting datasets chronologically by Date...")
        sort_idx = raw_dates["Date"].argsort()
        df_ml = df_ml.iloc[sort_idx].reset_index(drop=True)
        raw_dates = raw_dates.iloc[sort_idx].reset_index(drop=True)
    else:
        print("Chronological order verified: Dates are monotonically increasing.")

    return df_ml, raw_dates["Date"]


def perform_time_based_split(df: pd.DataFrame, dates: pd.Series, train_ratio: float = 0.80):
    """
    Splits the data into training and testing sets based on chronological time order.
    Earlier observations -> Training data
    Later observations -> Testing data
    """
    total_samples = len(df)
    split_index = int(total_samples * train_ratio)

    train_df = df.iloc[:split_index].copy()
    test_df = df.iloc[split_index:].copy()

    train_dates = dates.iloc[:split_index]
    test_dates = dates.iloc[split_index:]

    print("\n" + "=" * 60)
    print("TIME-BASED TRAIN / TEST SPLIT SUMMARY")
    print("=" * 60)
    print(f"Total observations:   {total_samples}")
    print(f"Training observations: {len(train_df)} ({train_ratio * 100:.1f}%)")
    print(f"Testing observations:  {len(test_df)} ({(1 - train_ratio) * 100:.1f}%)")
    print(f"Training date range:   {train_dates.min().strftime('%Y-%m-%d')} to {train_dates.max().strftime('%Y-%m-%d')}")
    print(f"Testing date range:    {test_dates.min().strftime('%Y-%m-%d')} to {test_dates.max().strftime('%Y-%m-%d')}")
    print("=" * 60 + "\n")

    return train_df, test_df, (train_dates.min(), train_dates.max()), (test_dates.min(), test_dates.max())


def main():
    project_root = Path(__file__).resolve().parent.parent
    models_dir = Path(__file__).resolve().parent / "models"
    models_dir.mkdir(parents=True, exist_ok=True)

    df_ml, dates = load_data(project_root)

    leakage_cols = ["Units Sold", "Units Ordered", "Date"]
    for col in leakage_cols:
        if col in df_ml.columns:
            print(f"Dropping target leakage/date column: {col}")
            df_ml = df_ml.drop(columns=[col])

    if "Demand" not in df_ml.columns:
        raise KeyError("Target column 'Demand' not found in dataset.")

    train_df, test_df, train_date_bounds, test_date_bounds = perform_time_based_split(df_ml, dates, train_ratio=0.80)

    X_train = train_df.drop(columns=["Demand"])
    y_train = train_df["Demand"]
    X_test = test_df.drop(columns=["Demand"])
    y_test = test_df["Demand"]

    feature_names = list(X_train.columns)
    num_features = len(feature_names)

    print(f"Number of input features: {num_features}")
    print(f"Input feature list:\n{feature_names}\n")
    print(f"Target 'Demand' range (Train): min={y_train.min()}, max={y_train.max()}, mean={y_train.mean():.2f}")
    print(f"Target 'Demand' range (Test):  min={y_test.min()}, max={y_test.max()}, mean={y_test.mean():.2f}")

    model_params = {
        "n_estimators": 300,
        "max_depth": None,
        "min_samples_split": 2,
        "min_samples_leaf": 1,
        "random_state": 42,
        "n_jobs": -1,
    }

    print("\nTraining Random Forest Regressor with parameters:")
    for k, v in model_params.items():
        print(f"  {k}: {v}")

    model = RandomForestRegressor(**model_params)
    model.fit(X_train, y_train)
    print("\nModel training completed successfully.")

    y_pred_test = model.predict(X_test)
    y_pred_train = model.predict(X_train)

    test_mae = float(mean_absolute_error(y_test, y_pred_test))
    test_rmse = float(root_mean_squared_error(y_test, y_pred_test))
    test_r2 = float(r2_score(y_test, y_pred_test))

    train_mae = float(mean_absolute_error(y_train, y_pred_train))
    train_rmse = float(root_mean_squared_error(y_train, y_pred_train))
    train_r2 = float(r2_score(y_train, y_pred_train))

    print("\n" + "=" * 60)
    print("MODEL PERFORMANCE EVALUATION (REAL CALCULATED METRICS)")
    print("=" * 60)
    print(f"Training Set Metrics (n={len(X_train)}):")
    print(f"  MAE:  {train_mae:.4f}")
    print(f"  RMSE: {train_rmse:.4f}")
    print(f"  R²:   {train_r2:.4f}")
    print("-" * 60)
    print(f"Unseen Test Set Metrics (n={len(X_test)}):")
    print(f"  MAE:  {test_mae:.4f}")
    print(f"  RMSE: {test_rmse:.4f}")
    print(f"  R²:   {test_r2:.4f}")
    print("=" * 60 + "\n")

    model_path = models_dir / "random_forest_demand_model.pkl"
    joblib.dump(model, model_path)
    print(f"Trained model artifact saved to: {model_path}")

    categories_meta = {
        "Store ID": ["S001", "S002", "S003", "S004", "S005"],
        "Product ID": [f"P{i:04d}" for i in range(1, 21)],
        "Category": ["Clothing", "Electronics", "Furniture", "Groceries", "Toys"],
        "Region": ["East", "North", "South", "West"],
        "Weather Condition": ["Cloudy", "Rainy", "Snowy", "Sunny"],
        "Seasonality": ["Autumn", "Spring", "Summer", "Winter"],
    }

    numeric_meta = [
        "Inventory Level",
        "Price",
        "Discount",
        "Promotion",
        "Competitor Pricing",
        "Epidemic",
        "Year",
        "Month",
        "DayOfWeek",
        "Effective Price",
        "Competitive Price Difference",
        "Festival_Period"
    ]

    schema = {
        "feature_names": feature_names,
        "num_features": num_features,
        "target": "Demand",
        "categorical_columns": categories_meta,
        "numeric_columns": numeric_meta,
        "model_type": "RandomForestRegressor",
        "model_params": model_params,
        "metrics": {
            "test_mae": round(test_mae, 4),
            "test_rmse": round(test_rmse, 4),
            "test_r2": round(test_r2, 4),
            "train_mae": round(train_mae, 4),
            "train_rmse": round(train_rmse, 4),
            "train_r2": round(train_r2, 4)
        },
        "split_info": {
            "train_samples": len(X_train),
            "test_samples": len(X_test),
            "train_start_date": train_date_bounds[0].strftime("%Y-%m-%d"),
            "train_end_date": train_date_bounds[1].strftime("%Y-%m-%d"),
            "test_start_date": test_date_bounds[0].strftime("%Y-%m-%d"),
            "test_end_date": test_date_bounds[1].strftime("%Y-%m-%d")
        }
    }

    schema_path = models_dir / "feature_schema.json"
    with open(schema_path, "w", encoding="utf-8") as f:
        json.dump(schema, f, indent=2)
    print(f"Feature schema saved to: {schema_path}")

    sample_input = X_test.iloc[0:1]
    sample_actual = y_test.iloc[0]
    sample_pred = float(model.predict(sample_input)[0])
    print(f"\nSample Test Prediction Verification (Index {len(X_train)}):")
    print(f"  Actual Demand:    {sample_actual}")
    print(f"  Predicted Demand: {sample_pred:.2f}")
    print(f"  Absolute Error:   {abs(sample_actual - sample_pred):.2f}\n")


if __name__ == "__main__":
    main()

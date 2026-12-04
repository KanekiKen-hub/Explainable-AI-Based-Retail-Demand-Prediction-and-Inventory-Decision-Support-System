"""
Retail Intelligence - Inference Engine
Explainable AI-Based Retail Demand Prediction & Inventory Decision Support System

Loads the trained Random Forest model and feature schema to provide deterministic,
schema-aligned predictions.
"""

import json
from datetime import date
from pathlib import Path
from typing import Any, Dict, Optional

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor

try:
    from ml.validation_domain import PRODUCT_CATEGORIES, TRAINING_DOMAIN
except ImportError:  # pragma: no cover
    from validation_domain import PRODUCT_CATEGORIES, TRAINING_DOMAIN


class DemandPredictor:
    def __init__(self, models_dir: Optional[Path] = None):
        if models_dir is None:
            models_dir = Path(__file__).resolve().parent / "models"
        self.models_dir = models_dir

        self.model_path = models_dir / "random_forest_demand_model.pkl"
        self.schema_path = models_dir / "feature_schema.json"

        self.model: Optional[RandomForestRegressor] = None
        self.schema: Optional[Dict[str, Any]] = None
        self.feature_names = []
        self.explainer: Any = None

        self.load_artifacts()

    def load_artifacts(self):
        """Loads model file and schema JSON."""
        if not self.schema_path.exists():
            raise FileNotFoundError(f"Feature schema not found at {self.schema_path}. Train the model first.")

        with open(self.schema_path, "r", encoding="utf-8") as f:
            self.schema = json.load(f)

        self.feature_names = self.schema["feature_names"]

        if not self.model_path.exists():
            raise FileNotFoundError(
                f"Random Forest model not found at {self.model_path}. Train the model first."
            )

        model = joblib.load(self.model_path)
        if not isinstance(model, RandomForestRegressor):
            raise TypeError(
                f"Expected a RandomForestRegressor at {self.model_path}, "
                f"found {type(model).__name__}."
            )
        self.model = model

    def validate_input(self, raw_data: Dict[str, Any]) -> None:
        """Reject unsupported domains and invalid numeric values before inference."""
        if not self.schema:
            raise RuntimeError("Feature schema is not loaded.")

        categorical_columns = self.schema["categorical_columns"]
        field_to_column = {
            "storeId": "Store ID",
            "productId": "Product ID",
            "category": "Category",
            "region": "Region",
            "weatherCondition": "Weather Condition",
            "seasonality": "Seasonality",
        }

        for field, column in field_to_column.items():
            value = str(raw_data.get(field, raw_data.get(column, ""))).strip()
            supported = categorical_columns[column]
            if value not in supported:
                raise ValueError(
                    f"Unsupported {field} '{value}'. Supported values: {', '.join(supported)}"
                )

        product_id = str(raw_data.get("productId", raw_data.get("Product ID", ""))).strip()
        category = str(raw_data.get("category", raw_data.get("Category", ""))).strip()
        if PRODUCT_CATEGORIES.get(product_id) != category:
            raise ValueError(
                f"Category '{category}' is inconsistent with catalog product {product_id}."
            )

        numeric_fields = {
            "price": "price",
            "discount": "discount",
            "inventoryLevel": "inventoryLevel",
            "competitorPricing": "competitorPricing",
            "year": "year",
            "month": "month",
            "dayOfWeek": "dayOfWeek",
        }
        numeric_values = {}
        for field, domain_field in numeric_fields.items():
            value = raw_data.get(field)
            if value is None:
                raise ValueError(f"{field} is required.")
            if isinstance(value, bool):
                raise ValueError(f"{field} must be numeric, not boolean.")
            try:
                numeric_value = float(value)
            except (TypeError, ValueError) as error:
                raise ValueError(f"{field} must be a finite number.") from error
            if not np.isfinite(numeric_value):
                raise ValueError(f"{field} must be a finite number.")
            bounds = TRAINING_DOMAIN["numericBounds"][domain_field]
            if numeric_value < bounds["min"] or numeric_value > bounds["max"]:
                raise ValueError(
                    f"{field} must be between {bounds['min']} and {bounds['max']}, inclusive training-data bounds."
                )
            if domain_field in {"inventoryLevel", "year", "month", "dayOfWeek"} and not numeric_value.is_integer():
                raise ValueError(f"{field} must be a whole number.")
            numeric_values[field] = numeric_value

        effective_price = numeric_values["price"] * (
            1.0 - numeric_values["discount"] / 100.0
        )
        competitive_price_difference = (
            effective_price - numeric_values["competitorPricing"]
        )
        derived_values = {
            "effectivePrice": effective_price,
            "competitivePriceDifference": competitive_price_difference,
        }
        for field, value in derived_values.items():
            bounds = TRAINING_DOMAIN["numericBounds"][field]
            if value < bounds["min"] or value > bounds["max"]:
                raise ValueError(
                    f"{field} ({value:.2f}) is outside observed training-data bounds "
                    f"({bounds['min']} to {bounds['max']})."
                )

        forecast_date = raw_data.get("forecastDate")
        if not isinstance(forecast_date, str):
            raise ValueError("forecastDate is required in YYYY-MM-DD format.")
        try:
            parsed_date = date.fromisoformat(forecast_date)
        except ValueError as error:
            raise ValueError("forecastDate must be a valid YYYY-MM-DD calendar date.") from error
        if (
            parsed_date.isoformat() != forecast_date
            or forecast_date < TRAINING_DOMAIN["dateRange"]["min"]
            or forecast_date > TRAINING_DOMAIN["dateRange"]["max"]
        ):
            raise ValueError(
                "forecastDate must be within the inclusive training date range "
                f"{TRAINING_DOMAIN['dateRange']['min']} to {TRAINING_DOMAIN['dateRange']['max']}."
            )
        if (
            numeric_values["year"] != parsed_date.year
            or numeric_values["month"] != parsed_date.month
            or numeric_values["dayOfWeek"] != parsed_date.weekday()
        ):
            raise ValueError(
                "year, month, and dayOfWeek must match forecastDate."
            )

    def preprocess_input(self, raw_data: Dict[str, Any]) -> pd.DataFrame:
        """
        Transforms raw client/backend input into the exact 54-feature vector
        matching the training schema and order.
        """
        self.validate_input(raw_data)
        year = int(raw_data["year"])
        month = int(raw_data["month"])
        day_of_week = int(raw_data["dayOfWeek"])

        price = float(raw_data["price"])
        discount = float(raw_data["discount"])
        inventory_level = float(raw_data["inventoryLevel"])
        competitor_pricing = float(raw_data["competitorPricing"])

        promotion_val = raw_data.get("promotion", raw_data.get("Promotion", 0))
        promotion = 1 if (promotion_val is True or promotion_val == 1 or str(promotion_val).lower() == "true") else 0

        festival_val = raw_data.get("festivalPeriod", raw_data.get("Festival_Period", raw_data.get("festival_period", 0)))
        festival_period = 1 if (festival_val is True or festival_val == 1 or str(festival_val).lower() == "true") else 0

        epidemic_val = raw_data.get("epidemic", raw_data.get("Epidemic", 0))
        epidemic = 1 if (epidemic_val is True or epidemic_val == 1 or str(epidemic_val).lower() == "true") else 0

        effective_price = price * (1.0 - (discount / 100.0))
        comp_price_diff = effective_price - competitor_pricing

        features_dict = {feat: 0.0 for feat in self.feature_names}

        if "Inventory Level" in features_dict:
            features_dict["Inventory Level"] = inventory_level
        if "Price" in features_dict:
            features_dict["Price"] = price
        if "Discount" in features_dict:
            features_dict["Discount"] = discount
        if "Promotion" in features_dict:
            features_dict["Promotion"] = float(promotion)
        if "Competitor Pricing" in features_dict:
            features_dict["Competitor Pricing"] = competitor_pricing
        if "Epidemic" in features_dict:
            features_dict["Epidemic"] = float(epidemic)
        if "Year" in features_dict:
            features_dict["Year"] = float(year)
        if "Month" in features_dict:
            features_dict["Month"] = float(month)
        if "DayOfWeek" in features_dict:
            features_dict["DayOfWeek"] = float(day_of_week)
        if "Effective Price" in features_dict:
            features_dict["Effective Price"] = effective_price
        if "Competitive Price Difference" in features_dict:
            features_dict["Competitive Price Difference"] = comp_price_diff
        if "Festival_Period" in features_dict:
            features_dict["Festival_Period"] = float(festival_period)

        store_id = str(raw_data.get("storeId", raw_data.get("Store ID", ""))).strip()
        product_id = str(raw_data.get("productId", raw_data.get("Product ID", ""))).strip()
        category = str(raw_data.get("category", raw_data.get("Category", ""))).strip()
        region = str(raw_data.get("region", raw_data.get("Region", ""))).strip()
        weather = str(raw_data.get("weatherCondition", raw_data.get("Weather Condition", ""))).strip()
        season = str(raw_data.get("seasonality", raw_data.get("Seasonality", ""))).strip()

        col_store = f"Store ID_{store_id}"
        if col_store in features_dict:
            features_dict[col_store] = 1.0

        col_product = f"Product ID_{product_id}"
        if col_product in features_dict:
            features_dict[col_product] = 1.0

        col_cat = f"Category_{category}"
        if col_cat in features_dict:
            features_dict[col_cat] = 1.0

        col_reg = f"Region_{region}"
        if col_reg in features_dict:
            features_dict[col_reg] = 1.0

        col_weather = f"Weather Condition_{weather}"
        if col_weather in features_dict:
            features_dict[col_weather] = 1.0

        col_season = f"Seasonality_{season}"
        if col_season in features_dict:
            features_dict[col_season] = 1.0

        row_values = [features_dict[col] for col in self.feature_names]
        return pd.DataFrame([row_values], columns=self.feature_names)

    def predict(self, raw_data: Dict[str, Any]) -> float:
        """Executes model inference and returns the predicted unit demand."""
        df_features = self.preprocess_input(raw_data)
        prediction = self._predict_raw(df_features)
        return float(round(max(0.0, prediction), 2))

    def _predict_raw(self, df_features: pd.DataFrame) -> float:
        """Runs the loaded model on an already schema-aligned feature row."""
        if self.model is None:
            self.load_artifacts()

        return float(self.model.predict(df_features)[0])

    def predict_with_explanation(self, raw_data: Dict[str, Any]) -> Dict[str, Any]:
        """Predicts and explains the same schema-aligned Random Forest input row."""
        df_features = self.preprocess_input(raw_data)
        raw_prediction = self._predict_raw(df_features)
        predicted_demand = float(round(max(0.0, raw_prediction), 2))

        try:
            if self.explainer is None:
                import shap

                self.explainer = shap.TreeExplainer(self.model)
            shap_values = np.asarray(self.explainer.shap_values(df_features))
            base_value = float(np.asarray(self.explainer.expected_value).reshape(-1)[0])
        except Exception as error:
            raise RuntimeError(f"SHAP explanation could not be generated: {error}") from error

        if shap_values.ndim != 2 or shap_values.shape != (1, len(self.feature_names)):
            raise RuntimeError(
                "SHAP returned an unexpected contribution shape "
                f"{shap_values.shape}; expected (1, {len(self.feature_names)})."
            )

        feature_values = df_features.iloc[0]
        contributions = shap_values[0]
        features = []
        for feature_name, feature_value, shap_value in zip(
            self.feature_names, feature_values, contributions
        ):
            contribution = float(shap_value)
            features.append(
                {
                    "feature": feature_name,
                    "featureValue": float(feature_value),
                    "shapValue": contribution,
                    "effect": (
                        "increases"
                        if contribution > 0
                        else "decreases"
                        if contribution < 0
                        else "no_change"
                    ),
                }
            )

        return {
            "predictedDemand": predicted_demand,
            "rawPredictedDemand": float(max(0.0, raw_prediction)),
            "explanation": {
                "baseValue": base_value,
                "features": features,
            },
        }

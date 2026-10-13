"""
Retail Intelligence - Inference Engine
Explainable AI-Based Retail Demand Prediction & Inventory Decision Support System

Loads the trained Random Forest model and feature schema to provide deterministic,
schema-aligned predictions.
"""

import json
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, Optional

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor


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

    def preprocess_input(self, raw_data: Dict[str, Any]) -> pd.DataFrame:
        """
        Transforms raw client/backend input into the exact 54-feature vector
        matching the training schema and order.
        """
        now = datetime.now()
        year_val = raw_data.get("year") if raw_data.get("year") is not None else raw_data.get("Year")
        year = int(year_val) if year_val is not None else now.year

        month_val = raw_data.get("month") if raw_data.get("month") is not None else raw_data.get("Month")
        month = int(month_val) if month_val is not None else now.month

        day_val = raw_data.get("dayOfWeek") if raw_data.get("dayOfWeek") is not None else raw_data.get("DayOfWeek")
        day_of_week = int(day_val) if day_val is not None else now.weekday()

        price = float(raw_data.get("price", raw_data.get("Price", 0.0)) or 0.0)
        discount = float(raw_data.get("discount", raw_data.get("Discount", 0.0)) or 0.0)
        inventory_level = float(raw_data.get("inventoryLevel", raw_data.get("Inventory Level", 0.0)) or 0.0)

        comp_val = raw_data.get("competitorPricing") if raw_data.get("competitorPricing") is not None else raw_data.get("Competitor Pricing")
        competitor_pricing = float(comp_val) if comp_val is not None else price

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
            "explanation": {
                "baseValue": base_value,
                "features": features,
            },
        }

"""
Retail Intelligence - Python ML Inference Service (FastAPI)
Explainable AI-Based Retail Demand Prediction & Inventory Decision Support System

Exposes REST endpoints for demand forecasting using the trained Random Forest model.
"""

from datetime import date
from math import isfinite
from typing import Any, Literal, Optional
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, model_validator

try:
    from ml.predict import DemandPredictor
    from ml.validation_domain import PRODUCT_CATEGORIES, TRAINING_DOMAIN
except ImportError:  # pragma: no cover
    from predict import DemandPredictor
    from validation_domain import PRODUCT_CATEGORIES, TRAINING_DOMAIN

predictor: Optional[DemandPredictor] = None

@asynccontextmanager
async def lifespan(app: FastAPI):
    global predictor
    try:
        predictor = DemandPredictor()
        print("Model and feature schema loaded successfully at startup.")
    except Exception as e:
        print(f"Warning: Could not initialize model at startup: {e}")
    yield

app = FastAPI(
    title="Retail Intelligence ML Service",
    description="Random Forest demand prediction and SHAP explanation microservice",
    version="1.0.0",
    lifespan=lifespan
)


def _sanitize_validation_value(value: Any) -> Any:
    if isinstance(value, float) and not isfinite(value):
        return "non-finite numeric value"
    if isinstance(value, dict):
        return {key: _sanitize_validation_value(item) for key, item in value.items()}
    if isinstance(value, list):
        return [_sanitize_validation_value(item) for item in value]
    if value is None or isinstance(value, (str, int, bool)):
        return value
    return str(value)


@app.exception_handler(RequestValidationError)
async def request_validation_exception_handler(
    _request: Request,
    exc: RequestValidationError,
) -> JSONResponse:
    sanitized_errors = _sanitize_validation_value(exc.errors())
    return JSONResponse(status_code=422, content={"detail": sanitized_errors})

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class PredictionRequest(BaseModel):
    storeId: str = Field(..., description="Store Identifier, e.g. S001")
    productId: str = Field(..., description="Product Identifier, e.g. P0001")
    category: str = Field(..., description="Product Category, e.g. Electronics")
    region: str = Field(..., description="Store Region, e.g. North")
    price: float = Field(
        ...,
        ge=TRAINING_DOMAIN["numericBounds"]["price"]["min"],
        le=TRAINING_DOMAIN["numericBounds"]["price"]["max"],
        description="Unit Price within inclusive training-data bounds",
    )
    discount: float = Field(
        ...,
        ge=TRAINING_DOMAIN["numericBounds"]["discount"]["min"],
        le=TRAINING_DOMAIN["numericBounds"]["discount"]["max"],
        description="Discount percentage within inclusive training-data bounds",
    )
    promotion: bool = Field(default=False, description="Promotion active")
    weatherCondition: str = Field(..., description="Weather Condition, e.g. Sunny")
    seasonality: str = Field(..., description="Seasonality, e.g. Winter")
    inventoryLevel: int = Field(
        ...,
        ge=TRAINING_DOMAIN["numericBounds"]["inventoryLevel"]["min"],
        le=TRAINING_DOMAIN["numericBounds"]["inventoryLevel"]["max"],
        description="Current On-Hand Inventory Level within training-data bounds",
    )
    competitorPricing: float = Field(
        ...,
        ge=TRAINING_DOMAIN["numericBounds"]["competitorPricing"]["min"],
        le=TRAINING_DOMAIN["numericBounds"]["competitorPricing"]["max"],
        description="Competitor price within inclusive training-data bounds",
    )
    festivalPeriod: bool = Field(default=False, description="Festival period active")
    epidemic: bool = Field(default=False, description="Epidemic factor active")
    forecastDate: str = Field(..., description="Forecast date within the training date range")
    year: int = Field(
        ...,
        ge=TRAINING_DOMAIN["numericBounds"]["year"]["min"],
        le=TRAINING_DOMAIN["numericBounds"]["year"]["max"],
        description="Training-domain forecast year",
    )
    month: int = Field(
        ...,
        ge=TRAINING_DOMAIN["numericBounds"]["month"]["min"],
        le=TRAINING_DOMAIN["numericBounds"]["month"]["max"],
        description="Training-domain forecast month",
    )
    dayOfWeek: int = Field(
        ...,
        ge=TRAINING_DOMAIN["numericBounds"]["dayOfWeek"]["min"],
        le=TRAINING_DOMAIN["numericBounds"]["dayOfWeek"]["max"],
        description="Day of week (0=Mon, 6=Sun)",
    )

    @model_validator(mode="before")
    @classmethod
    def reject_invalid_numeric_values(cls, values: Any) -> Any:
        numeric_fields = (
            "price",
            "discount",
            "inventoryLevel",
            "competitorPricing",
            "year",
            "month",
            "dayOfWeek",
        )
        if isinstance(values, dict):
            for field in numeric_fields:
                if isinstance(values.get(field), bool):
                    raise ValueError(f"{field} must be numeric, not boolean.")
                value = values.get(field)
                if value is not None:
                    try:
                        numeric_value = float(value)
                    except (TypeError, ValueError):
                        continue
                    if not isfinite(numeric_value):
                        raise ValueError(f"{field} must be finite; NaN and infinity are not allowed.")
        return values

    @model_validator(mode="after")
    def validate_catalog_and_derived_features(self) -> "PredictionRequest":
        if PRODUCT_CATEGORIES.get(self.productId) != self.category:
            raise ValueError(
                f"category '{self.category}' is inconsistent with catalog product {self.productId}."
            )

        try:
            forecast_date = date.fromisoformat(self.forecastDate)
        except ValueError as error:
            raise ValueError("forecastDate must be a valid YYYY-MM-DD calendar date.") from error
        if (
            forecast_date.isoformat() != self.forecastDate
            or self.forecastDate < TRAINING_DOMAIN["dateRange"]["min"]
            or self.forecastDate > TRAINING_DOMAIN["dateRange"]["max"]
        ):
            raise ValueError(
                "forecastDate must be within the inclusive training date range "
                f"{TRAINING_DOMAIN['dateRange']['min']} to {TRAINING_DOMAIN['dateRange']['max']}."
            )
        if (
            self.year != forecast_date.year
            or self.month != forecast_date.month
            or self.dayOfWeek != forecast_date.weekday()
        ):
            raise ValueError("year, month, and dayOfWeek must match forecastDate.")

        effective_price = self.price * (1 - self.discount / 100)
        competitive_difference = effective_price - self.competitorPricing
        for field, value in (
            ("effectivePrice", effective_price),
            ("competitivePriceDifference", competitive_difference),
        ):
            bounds = TRAINING_DOMAIN["numericBounds"][field]
            if value < bounds["min"] or value > bounds["max"]:
                raise ValueError(
                    f"{field} ({value:.2f}) is outside observed training-data bounds "
                    f"({bounds['min']} to {bounds['max']})."
                )
        return self

    class Config:
        json_schema_extra = {
            "example": {
                "storeId": "S001",
                "productId": "P0001",
                "category": "Electronics",
                "region": "North",
                "price": 15.75,
                "discount": 10.0,
                "promotion": True,
                "weatherCondition": "Sunny",
                "seasonality": "Winter",
                "festivalPeriod": True,
                "inventoryLevel": 50,
                "competitorPricing": 16.205,
                "epidemic": False,
                "forecastDate": "2023-08-31",
                "year": 2023,
                "month": 8,
                "dayOfWeek": 3,
            }
        }

class FeatureContribution(BaseModel):
    feature: str
    featureValue: float
    shapValue: float
    effect: Literal["increases", "decreases", "no_change"]

class PredictionExplanation(BaseModel):
    baseValue: float
    features: list[FeatureContribution]

class PredictionResponse(BaseModel):
    predictedDemand: float
    rawPredictedDemand: float
    explanation: PredictionExplanation

@app.get("/health", status_code=status.HTTP_200_OK)
def health_check():
    """Service health endpoint."""
    is_loaded = predictor is not None and predictor.model is not None
    return {
        "status": "healthy" if is_loaded else "degraded",
        "service": "retail-demand-ml-service",
        "model_loaded": is_loaded,
        "feature_count": len(predictor.feature_names) if is_loaded else 0
    }

@app.get("/model-info", status_code=status.HTTP_200_OK)
def model_info():
    """Returns metadata and metrics of the loaded model."""
    if predictor is None or predictor.schema is None:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Model artifacts not loaded.")
    return predictor.schema

@app.post("/predict", response_model=PredictionResponse, status_code=status.HTTP_200_OK)
def predict(request: PredictionRequest):
    """
    Validates input, applies the inference feature schema, and returns a
    Random Forest prediction with SHAP values for that exact input row.
    """
    global predictor
    if predictor is None or predictor.model is None:
        try:
            predictor = DemandPredictor()
        except FileNotFoundError as fnf_err:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=f"Model artifacts not found: {str(fnf_err)}"
            )
        except Exception as err:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Inference initialization failed: {str(err)}"
            )

    try:
        input_data = request.model_dump()
        result = predictor.predict_with_explanation(input_data)
        return PredictionResponse(**result)
    except ValueError as ve:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(ve))
    except RuntimeError as error:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(error),
        ) from error
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Prediction inference error: {str(e)}"
        )

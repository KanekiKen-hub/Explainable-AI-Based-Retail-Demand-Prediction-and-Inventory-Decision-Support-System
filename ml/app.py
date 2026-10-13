"""
Retail Intelligence - Python ML Inference Service (FastAPI)
Explainable AI-Based Retail Demand Prediction & Inventory Decision Support System

Exposes REST endpoints for demand forecasting using the trained Random Forest model.
"""

from typing import Literal, Optional
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

try:
    from ml.predict import DemandPredictor
except ImportError:  # pragma: no cover
    from predict import DemandPredictor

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
    price: float = Field(..., ge=0, description="Unit Price")
    discount: float = Field(default=0.0, ge=0, le=100, description="Discount percentage")
    promotion: bool = Field(default=False, description="Promotion active")
    weatherCondition: str = Field(..., description="Weather Condition, e.g. Sunny")
    seasonality: str = Field(..., description="Seasonality, e.g. Winter")
    inventoryLevel: float = Field(default=0.0, ge=0, description="Current On-Hand Inventory Level")
    competitorPricing: Optional[float] = Field(default=None, description="Competitor price")
    festivalPeriod: bool = Field(default=False, description="Festival period active")
    epidemic: bool = Field(default=False, description="Epidemic factor active")
    year: Optional[int] = Field(default=None, description="Year")
    month: Optional[int] = Field(default=None, description="Month (1-12)")
    dayOfWeek: Optional[int] = Field(default=None, description="Day of week (0=Mon, 6=Sun)")

    class Config:
        json_schema_extra = {
            "example": {
                "storeId": "S001",
                "productId": "P0001",
                "category": "Electronics",
                "region": "North",
                "price": 799.0,
                "discount": 10.0,
                "promotion": True,
                "weatherCondition": "Sunny",
                "seasonality": "Winter",
                "festivalPeriod": True,
                "inventoryLevel": 50.0,
                "competitorPricing": 820.0,
                "epidemic": False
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

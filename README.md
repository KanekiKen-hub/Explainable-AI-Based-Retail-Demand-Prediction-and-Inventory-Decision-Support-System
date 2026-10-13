# Retail Intelligence

Retail Intelligence is a demand forecasting and inventory decision-support application. A React dashboard submits forecast inputs to a NestJS API, which calls a Python FastAPI service backed by the production Random Forest model.

## Architecture

```text
React (Vite)
  └─ POST /api/predictions
       └─ NestJS API (port 3001)
            └─ POST /predict
                 └─ FastAPI ML service (port 8000)
                      ├─ schema-aligned preprocessing (54 model features)
                      ├─ Random Forest demand prediction
                      └─ SHAP TreeExplainer for the same feature row
```

The ML service returns the predicted demand, SHAP baseline, and each transformed model feature's value, signed contribution, and direction. NestJS passes the explanation through alongside its inventory recommendation. The Explainability page displays the response for the prediction that was just run.

## Production model and explainability

- The deployed model is `ml/models/random_forest_demand_model.pkl`.
- `ml/models/feature_schema.json` defines the exact feature order used by inference and SHAP.
- `ml/predict.py` applies the same `preprocess_input` output to prediction and SHAP.
- If the Random Forest artifact or SHAP explainer is unavailable, the ML endpoint reports an error; it does not fall back to XGBoost or fabricated values.
- XGBoost remains in the separate model-comparison experiment only.
- The chart shows feature values after preprocessing, actual SHAP contributions in demand units, and whether each contribution increases or decreases the model output. The model output is rounded for display, so its baseline plus contributions can differ from the displayed value by rounding.

## Run locally

Install Python dependencies in the project's virtual environment and install the Node dependencies:

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r ml\requirements.txt
npm install --prefix backend
npm install --prefix frontend
```

Start each service in a separate terminal from the project root:

```powershell
# Terminal 1: Python ML service on port 8000
.\.venv\Scripts\Activate.ps1
npm run start:ml
```

```powershell
# Terminal 2: NestJS API on port 3001
npm run dev:backend
```

```powershell
# Terminal 3: React/Vite app on port 5173
npm run dev:frontend
```

The Vite development server proxies `/api` requests to NestJS. NestJS uses `ML_SERVICE_URL` when set, or defaults to `http://127.0.0.1:8000`.

To use the feature, open the app's **Demand Forecast** page, submit a prediction, then choose **View this prediction's SHAP explanation**. The Explainability page uses the response passed from that prediction; opening or reloading it without a recent result prompts you to run a new prediction.

## Verification

```powershell
npm run build
npm --prefix backend run test
```

The FastAPI health endpoint is `http://127.0.0.1:8000/health`. `POST /predict` accepts the prediction form fields and returns the forecast with local SHAP contributions.

## Offline ML artifacts

Run the model comparison and offline explanation scripts from the project root:

```powershell
python ml\compare_models.py
python ml\explain.py
```

The comparison workflow evaluates Random Forest and other regression models. The offline SHAP script uses the trained Random Forest and a deterministic 10-row subset of the chronological test data to bound the cost of exact SHAP calculations. These saved artifacts are for offline analysis and are not consumed by the live API.

## Project structure

```text
backend/                 NestJS API, validation, inventory calculations
frontend/                React dashboard and prediction/explainability UI
ml/app.py                FastAPI inference and explanation endpoint
ml/predict.py            Random Forest loading, preprocessing, prediction, SHAP
ml/explain.py            Offline Random Forest SHAP report generation
ml/models/               Trained model and feature schema
ml/results/              Evaluation and generated analysis artifacts
```

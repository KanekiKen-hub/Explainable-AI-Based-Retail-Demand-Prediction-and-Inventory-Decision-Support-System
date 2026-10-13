# Retail Intelligence API

This NestJS service validates React prediction requests, forwards inference inputs to the Python FastAPI service, and calculates inventory recommendations. Its prediction endpoint is `POST /api/predictions` (port `3001` by default).

## Run locally

From the project root, start the Python ML service first, then start this API:

```powershell
npm run start:ml
npm run dev:backend
```

The ML service URL defaults to `http://127.0.0.1:8000`; set `ML_SERVICE_URL` to override it. The frontend development server proxies `/api` requests to this service.

## Validation

```powershell
npm --prefix backend run build
npm --prefix backend run test
npm --prefix backend run lint
```

The API returns the Random Forest demand prediction, the associated SHAP explanation from the same preprocessed feature row, and inventory recommendation fields. Model inference and SHAP computation are owned by the Python service.

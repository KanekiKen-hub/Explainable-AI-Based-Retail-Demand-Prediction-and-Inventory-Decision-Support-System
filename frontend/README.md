# Retail Intelligence Dashboard

This React and Vite application provides the Retail Intelligence dashboard. The Demand Forecast form posts to the NestJS API at `/api/predictions`; the API response contains the Random Forest prediction, inventory recommendation, and live SHAP explanation.

After a successful forecast, use **View this prediction’s SHAP explanation** to open the Explainability page. It displays the feature values passed to the model, signed SHAP contributions, and their direction for that prediction. The page does not contain mock SHAP data.

## Run and validate

From the project root:

```powershell
npm run dev:frontend
npm --prefix frontend run build
npm --prefix frontend run lint
```

The Vite development server runs on port `5173` and proxies `/api` requests to the NestJS service on port `3001`. Start both backend services before submitting a prediction.

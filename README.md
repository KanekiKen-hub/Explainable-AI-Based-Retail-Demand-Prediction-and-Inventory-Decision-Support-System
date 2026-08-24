<div align="center">

# Explainable AI-Based Retail Demand Prediction & Inventory Decision Support System

**A machine learning framework for forecasting retail product demand and supporting clearer inventory decisions.**

*Status: Under active development*

</div>

---

## Overview

Retail demand depends on more than past sales. Pricing, discounts, promotions, stock levels, product characteristics, weather, seasonality, regional conditions, and competitor pricing can all influence how much customers buy.

This project develops a structured machine learning workflow to estimate product demand from historical retail data. It pairs demand forecasting with explainability so that predictions can be understood before they are used to support inventory decisions.

> The goal is not only to predict demand, but to make the factors behind a prediction easier to interpret.

## Key Features

- **Data preparation** — Clean, validate, and prepare raw retail data for modeling.
- **Feature engineering** — Create useful time, pricing, competition, and business-condition features.
- **Demand prediction** — Train and compare regression models for retail demand forecasting.
- **Explainable AI** — Use SHAP to understand global feature importance and individual predictions.
- **Inventory decision support** — Connect expected demand with practical inventory-related decisions.

## Problem Statement

Retailers need reliable demand estimates to maintain appropriate stock levels. Poor estimates can lead to:

- Overstocking and unnecessary holding costs
- Stock shortages and lost sales
- Inefficient ordering decisions
- Excessive or insufficient inventory allocation

This project uses historical retail and business data to predict demand, then provides interpretable model insights to support more informed inventory planning.

## System Workflow

```text
Historical Retail Data
        │
        ▼
┌───────────────────────┐
│   Data Preparation    │
│  Cleaning • Validation│
│  Missing values       │
│  Duplicates • Outliers│
└───────────┬───────────┘
            │
            ▼
┌───────────────────────┐
│  Feature Engineering  │
│  Time • Festival      │
│  Effective price      │
│  Price competition    │
└───────────┬───────────┘
            │
            ▼
┌───────────────────────┐
│    ML Processing      │
│  Selection • Encoding │
│  Transformations      │
└───────────┬───────────┘
            │
            ▼
┌───────────────────────┐
│ Machine Learning Layer│
│ Linear Regression     │
│ Decision Tree         │
│ Random Forest         │
│ Gradient Boosting /   │
│ XGBoost               │
└───────────┬───────────┘
            │
            ▼
     Demand Prediction
            │
     ┌──────┴──────┐
     ▼             ▼
Model Evaluation   Explainable AI
MAE • RMSE • R²       SHAP
     │             │
     └──────┬──────┘
            ▼
 Inventory Decision Support
```

## Machine Learning Approach

The project is framed as a **supervised regression problem**:

```text
Input features (X) ──► Machine learning model f(X) ──► Predicted demand (y)
```

### Input Features

The model will learn from information such as store and product details, pricing, discount, promotion activity, inventory level, weather, seasonality, region, competitor pricing, and engineered features.

### Candidate Models

| Model | Purpose |
| --- | --- |
| Linear Regression | Establish a simple baseline. |
| Decision Tree Regressor | Capture non-linear, rule-based patterns. |
| Random Forest Regressor | Improve robustness by combining multiple decision trees. |
| Gradient Boosting / XGBoost Regressor | Evaluate complex relationships in structured retail data. |

Models will be compared using **MAE**, **RMSE**, and **R²** before a final model is selected.

## Feature Engineering Highlights

| Feature | Description |
| --- | --- |
| Date-based features | Extract year, month, and day of week from the original date column. |
| Festival period | Flag periods surrounding major festivals or events. |
| Effective price | Calculate the selling price after discount. |
| Competitive price difference | Compare the effective product price with competitor pricing. |

```text
Effective Price = Price × (1 - Discount / 100)

Competitive Price Difference = Effective Price - Competitor Pricing
```

Interpretation of competitive price difference:

- Negative value: the product is relatively cheaper
- Positive value: the product is relatively more expensive
- Zero: similar pricing

### Planned Feature Processing

- **One-hot encoding:** Store ID, Product ID, Category, Region, Weather Condition, and Seasonality
- **Binary variables:** Promotion, Epidemic, and Festival Period
- **Numerical variables:** Pricing, inventory, discount, and other continuous values remain numerical
- **Feature scaling:** Evaluated according to the requirements of the selected model

## Explainable AI

After selecting the final model, the project plans to use **SHAP (SHapley Additive exPlanations)** to make predictions more interpretable.

SHAP can help identify:

- Global feature importance
- Features that most influence predicted demand
- Positive or negative contributions of individual features
- Reasons behind a specific prediction

```text
Input Features → ML Model → Predicted Demand → SHAP → Feature Contribution Analysis
```

## Inventory Decision Support

Predicted demand is intended to act as an input for inventory-related decisions.

```text
Historical Data → Demand Prediction → Expected Product Demand → Inventory Decision Support
```

This component is planned to connect machine learning outputs with practical retail decision-making.

## Planned Project Structure

```text
retail-demand-prediction/
│
├── data/
│   ├── raw/
│   └── processed/
│
├── data_pipeline/
│   ├── cleaning.py
│   ├── validation.py
│   ├── feature_engineering.py
│   └── preprocessing.py
│
├── model_engine/
│   ├── models.py
│   ├── train.py
│   └── evaluate.py
│
├── explainability/
│   └── shap_analysis.py
│
├── inventory_engine/
│   └── recommendations.py
│
├── dashboard/
│   └── retail-demand-dashboard-mockup.html
│
├── notebooks/
├── docs/
├── main.py
├── requirements.txt
└── README.md
```

## Technology Stack

| Area | Technologies |
| --- | --- |
| Data processing | Python, Pandas, NumPy |
| Machine learning | Scikit-learn, XGBoost / Gradient Boosting |
| Explainable AI | SHAP |
| Visualization | Matplotlib, Seaborn |
| Development & version control | Git, GitHub |

## Development Status

| Component | Status |
| --- | --- |
| Project Definition | Completed |
| Dataset Understanding | Completed |
| Data Cleaning Strategy | Completed |
| Feature Engineering Plan | Completed |
| Data Preprocessing Strategy | Completed |
| Dashboard Prototype | Completed |
| ML Model Selection Plan | Completed |
| ML-Ready Dataset Preparation | In Progress |
| Model Training | Pending |
| Model Evaluation | Pending |
| Explainable AI Integration | Pending |
| Inventory Decision Support | Pending |

## Roadmap

- [x] Define the project scope and objectives
- [x] Understand the dataset
- [x] Plan data cleaning and preprocessing
- [x] Plan feature engineering
- [x] Create the dashboard prototype
- [ ] Prepare the ML-ready dataset
- [ ] Train and compare regression models
- [ ] Evaluate models and select the final approach
- [ ] Integrate SHAP-based explanations
- [ ] Build inventory decision-support logic
- [ ] Connect the final workflow with the dashboard

## Current Focus

The current focus is preparing the dataset for machine learning and finalizing the model pipeline.

---

This project is under active development. The README will be updated as the data pipeline, models, explainability layer, and inventory-support components are implemented.

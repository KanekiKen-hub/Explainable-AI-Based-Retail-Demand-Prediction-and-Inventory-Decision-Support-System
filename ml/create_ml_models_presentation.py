from __future__ import annotations

import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN
from pptx.util import Inches, Pt

PROJECT_ROOT = Path(__file__).resolve().parent.parent
RESULTS_DIR = PROJECT_ROOT / "ml" / "results"
GRAPHS_DIR = RESULTS_DIR / "graphs"
ASSET_DIR = RESULTS_DIR / "presentation_assets"
ASSET_DIR.mkdir(parents=True, exist_ok=True)
OUTPUT_PATH = PROJECT_ROOT / "Retail_Intelligence_ML_Models_Presentation.pptx"


def create_dot_plot(csv_path: Path, output_path: Path, title: str, xlabel: str, ylabel: str, top_n: int | None = None):
    df = pd.read_csv(csv_path)
    if "Feature" in df.columns and "Importance" in df.columns:
        df = df.rename(columns={"Feature": "Feature", "Importance": "Importance"})
    elif "feature" in df.columns and "importance" in df.columns:
        df = df.rename(columns={"feature": "Feature", "importance": "Importance"})
    else:
        raise ValueError(f"Unsupported CSV for dot plot: {csv_path}")

    df = df.sort_values("Importance", ascending=False).reset_index(drop=True)
    if top_n is not None:
        df = df.head(top_n)

    y_positions = list(range(len(df)))
    fig, ax = plt.subplots(figsize=(10, 7))
    ax.scatter(df["Importance"], y_positions, s=40, color="#1d4ed8")
    ax.set_yticks(y_positions)
    ax.set_yticklabels(df["Feature"], fontsize=8)
    ax.invert_yaxis()
    ax.set_xlabel(xlabel, fontsize=11)
    ax.set_ylabel(ylabel, fontsize=11)
    ax.set_title(title, fontsize=14, pad=12)
    ax.grid(axis="x", linestyle="--", alpha=0.25)
    plt.tight_layout()
    fig.savefig(output_path, dpi=300)
    plt.close(fig)


def build_xgb_feature_importance_dot():
    csv_path = RESULTS_DIR / "xgboost_feature_importance.csv"
    out_path = ASSET_DIR / "xgb_feature_importance_dot.png"
    create_dot_plot(
        csv_path=csv_path,
        output_path=out_path,
        title="XGBoost Feature Importance (Model Reliance)",
        xlabel="Importance",
        ylabel="Feature",
        top_n=15,
    )
    return out_path


def build_shap_feature_importance_dot():
    csv_path = RESULTS_DIR / "shap_values.csv"
    out_path = ASSET_DIR / "shap_feature_importance_dot.png"
    df = pd.read_csv(csv_path)
    mean_abs = df.abs().mean(axis=0).sort_values(ascending=False)
    mean_abs = mean_abs.reset_index()
    mean_abs.columns = ["Feature", "Importance"]
    mean_abs = mean_abs.head(15)
    mean_abs.to_csv(ASSET_DIR / "shap_feature_importance_ranked.csv", index=False)

    fig, ax = plt.subplots(figsize=(10, 7))
    y_positions = list(range(len(mean_abs)))
    ax.scatter(mean_abs["Importance"], y_positions, s=40, color="#2563eb")
    ax.set_yticks(y_positions)
    ax.set_yticklabels(mean_abs["Feature"], fontsize=8)
    ax.invert_yaxis()
    ax.set_xlabel("Mean |SHAP value|", fontsize=11)
    ax.set_ylabel("Feature", fontsize=11)
    ax.set_title("SHAP Feature Importance (Mean Absolute SHAP Value)", fontsize=14, pad=12)
    ax.grid(axis="x", linestyle="--", alpha=0.25)
    plt.tight_layout()
    fig.savefig(out_path, dpi=300)
    plt.close(fig)
    return out_path


def set_slide_bg(slide):
    fill = slide.background.fill
    fill.solid()
    fill.fore_color.rgb = RGBColor(248, 250, 252)


def add_title(slide, title, font_size=24):
    box = slide.shapes.add_textbox(Inches(0.5), Inches(0.15), Inches(12.5), Inches(0.6))
    tf = box.text_frame
    tf.text = title
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.LEFT
    run = p.runs[0]
    run.font.name = "Aptos"
    run.font.size = Pt(font_size)
    run.font.bold = True
    run.font.color.rgb = RGBColor(15, 23, 42)


def add_speaker_note(slide, text):
    note_box = slide.shapes.add_textbox(Inches(0.5), Inches(6.85), Inches(12.3), Inches(0.35))
    tf = note_box.text_frame
    tf.text = text
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.LEFT
    run = p.runs[0]
    run.font.name = "Aptos"
    run.font.size = Pt(8)
    run.font.italic = True
    run.font.color.rgb = RGBColor(71, 85, 105)


def add_image(slide, image_path: Path, left: float, top: float, width: float, height: float):
    slide.shapes.add_picture(str(image_path), Inches(left), Inches(top), Inches(width), Inches(height))


def add_metrics_table(slide, metrics: dict):
    table_data = [
        ["Model", "MAE", "RMSE", "R²"],
        ["Linear Regression", f"{metrics['Linear Regression']['MAE']:.4f}", f"{metrics['Linear Regression']['RMSE']:.4f}", f"{metrics['Linear Regression']['R2']:.4f}"],
        ["Decision Tree", f"{metrics['Decision Tree']['MAE']:.4f}", f"{metrics['Decision Tree']['RMSE']:.4f}", f"{metrics['Decision Tree']['R2']:.4f}"],
        ["Random Forest", f"{metrics['Random Forest']['MAE']:.4f}", f"{metrics['Random Forest']['RMSE']:.4f}", f"{metrics['Random Forest']['R2']:.4f}"],
        ["XGBoost", f"{metrics['XGBoost']['MAE']:.4f}", f"{metrics['XGBoost']['RMSE']:.4f}", f"{metrics['XGBoost']['R2']:.4f}"],
    ]
    table = slide.shapes.add_table(len(table_data), 4, Inches(0.8), Inches(1.3), Inches(11.8), Inches(3.7)).table
    table.columns[0].width = Inches(3.4)
    table.columns[1].width = Inches(2.1)
    table.columns[2].width = Inches(2.1)
    table.columns[3].width = Inches(2.1)
    for row_idx, row in enumerate(table_data):
        for col_idx, value in enumerate(row):
            cell = table.cell(row_idx, col_idx)
            cell.text = str(value)
            cell.fill.solid()
            for paragraph in cell.text_frame.paragraphs:
                for run in paragraph.runs:
                    run.font.name = "Aptos"
                    run.font.size = Pt(11)
                    if row_idx == 0:
                        run.font.bold = True
                        run.font.color.rgb = RGBColor(255, 255, 255)
                        cell.fill.fore_color.rgb = RGBColor(15, 23, 42)
                    else:
                        run.font.color.rgb = RGBColor(15, 23, 42)
                        if row_idx % 2 == 1:
                            cell.fill.fore_color.rgb = RGBColor(239, 246, 255)
                        else:
                            cell.fill.fore_color.rgb = RGBColor(255, 255, 255)
            if row_idx == 0:
                cell.text = str(value)
    return table


def add_model_result_box(slide, model_name, mae, rmse, r2):
    box = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(0.8), Inches(1.6), Inches(11.8), Inches(1.5))
    box.fill.solid()
    box.fill.fore_color.rgb = RGBColor(255, 255, 255)
    box.line.color.rgb = RGBColor(203, 213, 225)
    tf = box.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.text = f"{model_name}\nMAE = {mae:.4f}\nRMSE = {rmse:.4f}\nR² = {r2:.4f}"
    p.alignment = PP_ALIGN.LEFT
    run = p.runs[0]
    run.font.name = "Aptos"
    run.font.size = Pt(20)
    run.font.bold = True
    run.font.color.rgb = RGBColor(15, 23, 42)
    p2 = tf.add_paragraph()
    p2.text = ""


def build_presentation():
    metrics = json.loads((RESULTS_DIR / "model_metrics.json").read_text())
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)

    xgb_dot = build_xgb_feature_importance_dot()
    shap_dot = build_shap_feature_importance_dot()

    # Slide 1: Models Evaluated
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_title(slide, "Models Evaluated")
    model_box = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(0.8), Inches(1.1), Inches(11.8), Inches(4.4))
    model_box.fill.solid()
    model_box.fill.fore_color.rgb = RGBColor(255, 255, 255)
    model_box.line.color.rgb = RGBColor(203, 213, 225)
    tf = model_box.text_frame
    tf.word_wrap = True
    lines = [
        "1. Linear Regression",
        "2. Decision Tree Regressor",
        "3. Random Forest Regressor",
        "4. XGBoost Regressor",
    ]
    for idx, line in enumerate(lines):
        p = tf.paragraphs[0] if idx == 0 else tf.add_paragraph()
        p.text = line
        p.alignment = PP_ALIGN.LEFT
        p.level = 0
        run = p.runs[0]
        run.font.name = "Aptos"
        run.font.size = Pt(22 if idx < 2 else 20)
        run.font.bold = True
        run.font.color.rgb = RGBColor(15, 23, 42)
    add_speaker_note(slide, "Speaker notes: Linear regression fits a linear relationship; decision tree learns recursive splits; random forest averages many trees; XGBoost builds gradient-boosted decision trees.")

    # Slide 2: Evaluation Metrics
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_title(slide, "Evaluation Metrics")
    metrics_box = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(0.8), Inches(1.2), Inches(11.8), Inches(4.6))
    metrics_box.fill.solid()
    metrics_box.fill.fore_color.rgb = RGBColor(255, 255, 255)
    metrics_box.line.color.rgb = RGBColor(203, 213, 225)
    tf = metrics_box.text_frame
    tf.word_wrap = True
    metrics_lines = [
        "MAE = mean absolute error = average absolute difference between actual and predicted demand.",
        "RMSE = root mean squared error = penalizes larger errors more strongly than MAE.",
        "R² = coefficient of determination = proportion of variance explained by the model.",
        "Formulae: MAE = (1/n) Σ|y - ŷ|; RMSE = sqrt((1/n) Σ(y - ŷ)^2); R² = 1 - Σ(y - ŷ)^2 / Σ(y - ȳ)^2.",
    ]
    for idx, line in enumerate(metrics_lines):
        p = tf.paragraphs[0] if idx == 0 else tf.add_paragraph()
        p.text = line
        p.alignment = PP_ALIGN.LEFT
        run = p.runs[0]
        run.font.name = "Aptos"
        run.font.size = Pt(20 if idx < 3 else 18)
        run.font.color.rgb = RGBColor(15, 23, 42)
    add_speaker_note(slide, "Speaker notes: MAE measures average absolute error, RMSE emphasizes larger mistakes, and R² measures explained variance on the test set.")

    # Slide 3: Linear Regression Results
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_title(slide, "Linear Regression Results")
    add_model_result_box(slide, "Linear Regression", metrics["Linear Regression"]["MAE"], metrics["Linear Regression"]["RMSE"], metrics["Linear Regression"]["R2"])
    text_box = slide.shapes.add_textbox(Inches(0.8), Inches(3.2), Inches(11.8), Inches(1.8))
    tf = text_box.text_frame
    tf.text = "Test-set performance: MAE = 25.6942, RMSE = 33.0856, R² = 0.4368. This model is a linear baseline and shows the weakest overall predictive fit among the evaluated models."
    for paragraph in tf.paragraphs:
        for run in paragraph.runs:
            run.font.name = "Aptos"
            run.font.size = Pt(19)
            run.font.color.rgb = RGBColor(15, 23, 42)
    add_speaker_note(slide, "Speaker notes: This baseline model is easy to interpret but underfits demand variation, with the highest error and lowest R² among the four evaluated models.")

    # Slide 4: Linear Regression Diagnostics
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_title(slide, "Linear Regression — Diagnostic Plots")
    add_image(slide, GRAPHS_DIR / "actual_vs_predicted_linear_regression.png", 0.45, 1.15, 2.9, 2.4)
    add_image(slide, GRAPHS_DIR / "residual_linear_regression.png", 3.6, 1.15, 2.9, 2.4)
    add_image(slide, GRAPHS_DIR / "residual_distribution_linear_regression.png", 6.75, 1.15, 2.9, 2.4)
    add_image(slide, GRAPHS_DIR / "absolute_error_distribution_linear_regression.png", 9.9, 1.15, 2.9, 2.4)
    add_image(slide, GRAPHS_DIR / "actual_vs_predicted_over_time_linear_regression.png", 3.15, 3.95, 6.95, 2.2)
    add_speaker_note(slide, "Speaker notes: The residual and absolute-error plots show larger error spread and weaker temporal alignment than the stronger models.")

    # Slide 5: Decision Tree Results
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_title(slide, "Decision Tree Results")
    add_model_result_box(slide, "Decision Tree Regressor", metrics["Decision Tree"]["MAE"], metrics["Decision Tree"]["RMSE"], metrics["Decision Tree"]["R2"])
    text_box = slide.shapes.add_textbox(Inches(0.8), Inches(3.2), Inches(11.8), Inches(1.7))
    tf = text_box.text_frame
    tf.text = "Test-set performance: MAE = 14.9022, RMSE = 23.3380, R² = 0.7198. The tree captures nonlinear structure better than linear regression, but it still shows more spread than Random Forest."
    for paragraph in tf.paragraphs:
        for run in paragraph.runs:
            run.font.name = "Aptos"
            run.font.size = Pt(19)
            run.font.color.rgb = RGBColor(15, 23, 42)
    add_speaker_note(slide, "Speaker notes: Decision trees can model nonlinear trends but are sensitive to branch splits, and the residuals remain broader than the strongest benchmark model.")

    # Slide 6: Decision Tree Diagnostics
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_title(slide, "Decision Tree — Diagnostic Plots")
    add_image(slide, GRAPHS_DIR / "actual_vs_predicted_decision_tree.png", 0.45, 1.15, 2.9, 2.4)
    add_image(slide, GRAPHS_DIR / "residual_decision_tree.png", 3.6, 1.15, 2.9, 2.4)
    add_image(slide, GRAPHS_DIR / "residual_distribution_decision_tree.png", 6.75, 1.15, 2.9, 2.4)
    add_image(slide, GRAPHS_DIR / "absolute_error_distribution_decision_tree.png", 9.9, 1.15, 2.9, 2.4)
    add_image(slide, GRAPHS_DIR / "actual_vs_predicted_over_time_decision_tree.png", 3.15, 3.95, 6.95, 2.2)
    add_speaker_note(slide, "Speaker notes: The diagnostic graphs reveal a nonlinear fit with moderate error spread, and the time-series pattern is better than linear regression but still less stable than Random Forest.")

    # Slide 7: Random Forest Results
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_title(slide, "Random Forest Results")
    add_model_result_box(slide, "Random Forest Regressor", metrics["Random Forest"]["MAE"], metrics["Random Forest"]["RMSE"], metrics["Random Forest"]["R2"])
    text_box = slide.shapes.add_textbox(Inches(0.8), Inches(3.2), Inches(11.8), Inches(1.7))
    tf = text_box.text_frame
    tf.text = "Test-set performance: MAE = 11.4513, RMSE = 17.2928, R² = 0.8461. This is the strongest measured performance among the successfully evaluated models in this experiment."
    for paragraph in tf.paragraphs:
        for run in paragraph.runs:
            run.font.name = "Aptos"
            run.font.size = Pt(19)
            run.font.color.rgb = RGBColor(15, 23, 42)
    add_speaker_note(slide, "Speaker notes: Random Forest achieves the best metric profile on the chronological test split and is therefore the strongest measured benchmark in this study.")

    # Slide 8: Random Forest Diagnostics
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_title(slide, "Random Forest — Diagnostic Plots")
    add_image(slide, GRAPHS_DIR / "actual_vs_predicted_random_forest.png", 0.45, 1.15, 2.9, 2.4)
    add_image(slide, GRAPHS_DIR / "residual_random_forest.png", 3.6, 1.15, 2.9, 2.4)
    add_image(slide, GRAPHS_DIR / "residual_distribution_random_forest.png", 6.75, 1.15, 2.9, 2.4)
    add_image(slide, GRAPHS_DIR / "absolute_error_distribution_random_forest.png", 9.9, 1.15, 2.9, 2.4)
    add_image(slide, GRAPHS_DIR / "actual_vs_predicted_over_time_random_forest.png", 3.15, 3.95, 6.95, 2.2)
    add_speaker_note(slide, "Speaker notes: The residuals are tighter and the over-time forecast tracks actual demand more closely than the weaker baselines.")

    # Slide 9: XGBoost Results
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_title(slide, "XGBoost Results")
    add_model_result_box(slide, "XGBoost Regressor", metrics["XGBoost"]["MAE"], metrics["XGBoost"]["RMSE"], metrics["XGBoost"]["R2"])
    text_box = slide.shapes.add_textbox(Inches(0.8), Inches(3.2), Inches(11.8), Inches(1.7))
    tf = text_box.text_frame
    tf.text = "Test-set performance: MAE = 15.6809, RMSE = 21.4194, R² = 0.7639. XGBoost performs well and remains a strong candidate, but it is not the strongest measured benchmark in this experiment."
    for paragraph in tf.paragraphs:
        for run in paragraph.runs:
            run.font.name = "Aptos"
            run.font.size = Pt(19)
            run.font.color.rgb = RGBColor(15, 23, 42)
    add_speaker_note(slide, "Speaker notes: XGBoost is retained as a comparison model; the deployed Random Forest model supplies the live SHAP explanations.")

    # Slide 10: XGBoost Diagnostics
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_title(slide, "XGBoost — Diagnostic Plots")
    add_image(slide, GRAPHS_DIR / "actual_vs_predicted_xgboost.png", 0.45, 1.15, 2.9, 2.4)
    add_image(slide, GRAPHS_DIR / "residual_xgboost.png", 3.6, 1.15, 2.9, 2.4)
    add_image(slide, GRAPHS_DIR / "residual_distribution_xgboost.png", 6.75, 1.15, 2.9, 2.4)
    add_image(slide, GRAPHS_DIR / "absolute_error_distribution_xgboost.png", 9.9, 1.15, 2.9, 2.4)
    add_image(slide, GRAPHS_DIR / "actual_vs_predicted_over_time_xgboost.png", 3.15, 3.95, 6.95, 2.2)
    add_speaker_note(slide, "Speaker notes: XGBoost tracks the demand pattern well, with moderate residual spread and a clear temporal relationship between actual and predicted values.")

    # Slide 11: Model Performance Comparison
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_title(slide, "Model Performance Comparison")
    add_metrics_table(slide, metrics)
    text_box = slide.shapes.add_textbox(Inches(0.8), Inches(5.2), Inches(11.8), Inches(0.8))
    tf = text_box.text_frame
    tf.text = "Random Forest has the strongest measured performance among the four models based on these actual test-set metrics. XGBoost remains a strong alternative but does not have the best measured R² or MAE in this experiment."
    for paragraph in tf.paragraphs:
        for run in paragraph.runs:
            run.font.name = "Aptos"
            run.font.size = Pt(17)
            run.font.color.rgb = RGBColor(15, 23, 42)
    add_speaker_note(slide, "Speaker notes: The comparison table shows the actual results. Random Forest is the best among the successfully evaluated models according to MAE, RMSE, and R².")

    # Slide 12: Comparative Error Analysis
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_title(slide, "Comparative Error Analysis")
    text_box = slide.shapes.add_textbox(Inches(0.7), Inches(1.2), Inches(12.0), Inches(4.8))
    tf = text_box.text_frame
    analysis = [
        "• Linear Regression has the broadest residual spread and the largest absolute errors.",
        "• Decision Tree reduces errors substantially but still exhibits larger fluctuations than Random Forest.",
        "• Random Forest shows the tightest residual distribution and the lowest MAE / RMSE.",
        "• XGBoost remains competitive, with a visibly tighter error profile than linear regression but not the lowest measured error in this benchmark.",
        "• Temporal prediction plots confirm that the model with the strongest error profile also tracks demand most closely over time.",
        "• The key observation is that the best metric values correspond to the strongest overall alignment between observed and predicted demand.",
    ]
    for idx, line in enumerate(analysis):
        p = tf.paragraphs[0] if idx == 0 else tf.add_paragraph()
        p.text = line
        p.level = 0
        run = p.runs[0]
        run.font.name = "Aptos"
        run.font.size = Pt(19)
        run.font.color.rgb = RGBColor(15, 23, 42)
    add_speaker_note(slide, "Speaker notes: The residual and absolute-error distributions show error magnitude and spread directly, while the temporal plots indicate where prediction drift is most evident.")

    # Slide 13: XGBoost Configuration
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_title(slide, "XGBoost Configuration")
    config_box = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(0.9), Inches(1.4), Inches(11.5), Inches(4.5))
    config_box.fill.solid()
    config_box.fill.fore_color.rgb = RGBColor(255, 255, 255)
    config_box.line.color.rgb = RGBColor(203, 213, 225)
    tf = config_box.text_frame
    tf.word_wrap = True
    config_lines = [
        "objective = reg:squarederror",
        "n_estimators = 300",
        "learning_rate = 0.05",
        "max_depth = 6",
        "subsample = 0.8",
        "colsample_bytree = 0.8",
        "random_state = 42",
        "n_jobs = -1",
        "Interpretation: objective defines the regression loss; n_estimators controls the number of boosting rounds; learning_rate controls optimization step size; max_depth limits tree depth; subsample and colsample_bytree regularize the ensemble; random_state ensures reproducibility; n_jobs parallelizes fitting.",
    ]
    for idx, line in enumerate(config_lines):
        p = tf.paragraphs[0] if idx == 0 else tf.add_paragraph()
        p.text = line
        p.alignment = PP_ALIGN.LEFT
        run = p.runs[0]
        run.font.name = "Aptos"
        run.font.size = Pt(20 if idx < 8 else 17)
        run.font.color.rgb = RGBColor(15, 23, 42)
    add_speaker_note(slide, "Speaker notes: This is the actual XGBoost configuration used in the project. The settings balance predictive power, regularization, and reproducibility.")

    # Slide 14: XGBoost Feature Importance
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_title(slide, "XGBoost Feature Importance")
    add_image(slide, xgb_dot, 1.0, 1.4, 10.7, 4.5)
    text_box = slide.shapes.add_textbox(Inches(0.9), Inches(6.0), Inches(11.5), Inches(0.55))
    tf = text_box.text_frame
    tf.text = "Feature importance indicates model reliance / contribution, not causality. It ranks the features that most influence the XGBoost predictions on the evaluated test set."
    for paragraph in tf.paragraphs:
        for run in paragraph.runs:
            run.font.name = "Aptos"
            run.font.size = Pt(15)
            run.font.color.rgb = RGBColor(15, 23, 42)
    add_speaker_note(slide, "Speaker notes: This ranked dot plot is based on the real XGBoost feature-importance CSV and highlights which variables matter most for the model, with no causal claim intended.")

    # Slide 15: SHAP Summary / Beeswarm
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_title(slide, "SHAP Summary / Beeswarm")
    add_image(slide, GRAPHS_DIR / "shap_summary.png", 0.9, 1.25, 11.5, 4.9)
    text_box = slide.shapes.add_textbox(Inches(0.9), Inches(6.25), Inches(11.5), Inches(0.5))
    tf = text_box.text_frame
    tf.text = "Horizontal position = model contribution to prediction. Positive values push the prediction higher; negative values push it lower. Color indicates feature value."
    for paragraph in tf.paragraphs:
        for run in paragraph.runs:
            run.font.name = "Aptos"
            run.font.size = Pt(15)
            run.font.color.rgb = RGBColor(15, 23, 42)
    add_speaker_note(slide, "Speaker notes: SHAP explains how each feature shifts the prediction away from the baseline. Positive/negative effects are directly readable from the beeswarm plot.")

    # Slide 16: SHAP Feature Importance
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_title(slide, "SHAP Feature Importance")
    add_image(slide, shap_dot, 1.0, 1.35, 10.8, 4.7)
    text_box = slide.shapes.add_textbox(Inches(1.0), Inches(6.1), Inches(10.8), Inches(0.45))
    tf = text_box.text_frame
    tf.text = "This is a ranked dot plot of mean absolute SHAP values computed from the project’s actual SHAP output. It reflects magnitude of importance, not causality."
    for paragraph in tf.paragraphs:
        for run in paragraph.runs:
            run.font.name = "Aptos"
            run.font.size = Pt(15)
            run.font.color.rgb = RGBColor(15, 23, 42)
    add_speaker_note(slide, "Speaker notes: SHAP importance summarizes the mean absolute contribution of each feature, while the summary plot shows the direction and spread of those effects.")

    # Slide 17: SHAP Waterfall
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_title(slide, "SHAP Waterfall Explanation")
    add_image(slide, GRAPHS_DIR / "shap_waterfall_sample.png", 0.9, 1.35, 11.5, 4.8)
    text_box = slide.shapes.add_textbox(Inches(0.9), Inches(6.2), Inches(11.5), Inches(0.48))
    tf = text_box.text_frame
    tf.text = "This waterfall plot uses an actual observation from the dataset and shows how individual SHAP contributions move the prediction from the baseline to the final output."
    for paragraph in tf.paragraphs:
        for run in paragraph.runs:
            run.font.name = "Aptos"
            run.font.size = Pt(15)
            run.font.color.rgb = RGBColor(15, 23, 42)
    add_speaker_note(slide, "Speaker notes: The waterfall chart decomposes one prediction into feature-level contributions so the model’s final output can be explained in a transparent, instance-level way.")

    # Slide 18: ML Results Summary
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_slide_bg(slide)
    add_title(slide, "ML Results Summary")
    summary_box = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(0.8), Inches(1.3), Inches(11.7), Inches(4.5))
    summary_box.fill.solid()
    summary_box.fill.fore_color.rgb = RGBColor(255, 255, 255)
    summary_box.line.color.rgb = RGBColor(203, 213, 225)
    tf = summary_box.text_frame
    tf.word_wrap = True
    summary_lines = [
        "Random Forest achieved the best measured test performance among the four evaluated models (MAE = 11.4513, RMSE = 17.2928, R² = 0.8461).",
        "Decision Tree produced the second-best benchmark, followed by XGBoost and then linear regression.",
        "XGBoost remains a competitive comparison model, while the deployed Random Forest model provides live SHAP explanations.",
        "The actual experimental evidence indicates that Random Forest is the strongest measured benchmark on the chronological test set and is also the production prediction and explainability model.",
    ]
    for idx, line in enumerate(summary_lines):
        p = tf.paragraphs[0] if idx == 0 else tf.add_paragraph()
        p.text = line
        p.alignment = PP_ALIGN.LEFT
        run = p.runs[0]
        run.font.name = "Aptos"
        run.font.size = Pt(18 if idx < 2 else 17)
        run.font.color.rgb = RGBColor(15, 23, 42)
    add_speaker_note(slide, "Speaker notes: Random Forest is the best measured model on the current experiment and is deployed for live predictions with SHAP explanations; XGBoost remains a comparison model.")

    prs.save(OUTPUT_PATH)
    print(f"Saved presentation: {OUTPUT_PATH}")


if __name__ == "__main__":
    build_presentation()

from pathlib import Path
import json
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.enum.text import PP_ALIGN
from pptx.dml.color import RGBColor

ROOT = Path(__file__).resolve().parent.parent
ML_DIR = ROOT / 'ml'
GRAPHS_DIR = ML_DIR / 'results' / 'graphs'
OUTFILE = ROOT / 'Retail_Intelligence_ML_Deck.pptx'


# --- theme ---
NAVY = RGBColor(13, 17, 23)
BG = RGBColor(13, 17, 23)
PANEL = RGBColor(22, 27, 34)
TEXT = RGBColor(230, 237, 243)
MUTED = RGBColor(139, 148, 158)
BLUE = RGBColor(88, 166, 255)
GREEN = RGBColor(63, 185, 80)
ORANGE = RGBColor(210, 153, 45)
RED = RGBColor(248, 81, 73)
WHITE = RGBColor(255, 255, 255)


def set_background(slide, color=BG):
    fill = slide.background.fill
    fill.solid()
    fill.fore_color.rgb = color


def add_title(slide, title, subtitle=''):
    title_box = slide.shapes.add_textbox(Inches(0.6), Inches(0.4), Inches(12.8), Inches(0.7))
    tf = title_box.text_frame
    p = tf.paragraphs[0]
    p.text = title
    p.font.size = Pt(26)
    p.font.bold = True
    p.font.color.rgb = BLUE
    p.alignment = PP_ALIGN.LEFT

    if subtitle:
        sub_box = slide.shapes.add_textbox(Inches(0.6), Inches(1.05), Inches(12.8), Inches(0.35))
        stf = sub_box.text_frame
        sp = stf.paragraphs[0]
        sp.text = subtitle
        sp.font.size = Pt(12)
        sp.font.color.rgb = MUTED
        sp.font.bold = False
        sp.alignment = PP_ALIGN.LEFT

    line = slide.shapes.add_shape(1, Inches(0.6), Inches(1.45), Inches(0.8), Inches(0.08))
    line.fill.solid()
    line.fill.fore_color.rgb = BLUE
    line.line.fill.background()


def add_bullets(slide, items, left, top, width, height, font_size=18, color=TEXT, bullet_color=None):
    box = slide.shapes.add_textbox(left, top, width, height)
    tf = box.text_frame
    tf.word_wrap = True
    for idx, text in enumerate(items):
        p = tf.paragraphs[0] if idx == 0 else tf.add_paragraph()
        p.text = text
        p.level = 0
        p.font.size = Pt(font_size)
        p.font.color.rgb = color
        p.bullet = True
        if bullet_color:
            p.font.color.rgb = bullet_color
        p.space_after = Pt(6)


def add_textbox(slide, text, left, top, width, height, font_size=18, color=TEXT, bold=False, align=PP_ALIGN.LEFT):
    box = slide.shapes.add_textbox(left, top, width, height)
    tf = box.text_frame
    p = tf.paragraphs[0]
    p.text = text
    p.alignment = align
    p.font.size = Pt(font_size)
    p.font.color.rgb = color
    p.font.bold = bold
    return box


def add_panel(slide, left, top, width, height, title=None, title_color=BLUE):
    shape = slide.shapes.add_shape(1, left, top, width, height)
    shape.fill.solid()
    shape.fill.fore_color.rgb = PANEL
    shape.line.color.rgb = RGBColor(48, 54, 61)
    shape.line.width = 1
    if title:
        title_box = slide.shapes.add_textbox(left + Inches(0.15), top + Inches(0.1), width - Inches(0.3), Inches(0.3))
        tf = title_box.text_frame
        p = tf.paragraphs[0]
        p.text = title
        p.font.size = Pt(11)
        p.font.bold = True
        p.font.color.rgb = title_color
        p.alignment = PP_ALIGN.LEFT
    return shape


def add_metric_table(slide, metrics):
    rows, cols = 5, 4
    left, top, width, height = Inches(0.7), Inches(2.0), Inches(12.5), Inches(3.5)
    table = slide.shapes.add_table(rows, cols, left, top, width, height).table
    headers = ['Model', 'MAE', 'RMSE', 'R²']
    for c, h in enumerate(headers):
        cell = table.cell(0, c)
        cell.text = h
        cell.text_frame.paragraphs[0].font.bold = True
        cell.text_frame.paragraphs[0].font.size = Pt(12)
        cell.text_frame.paragraphs[0].font.color.rgb = MUTED
        cell.fill.solid()
        cell.fill.fore_color.rgb = RGBColor(22, 27, 34)

    for r, (model, vals) in enumerate(metrics.items(), start=1):
        for c, v in enumerate([model, vals['MAE'], vals['RMSE'], vals['R2']]):
            cell = table.cell(r, c)
            val = str(v)
            if c == 0:
                if model == 'Random Forest':
                    val = 'Random Forest'
                elif model == 'XGBoost':
                    val = 'XGBoost'
            else:
                val = f'{float(v):.4f}'
            cell.text = val
            cell.text_frame.paragraphs[0].font.size = Pt(11)
            cell.text_frame.paragraphs[0].font.color.rgb = TEXT
            if model == 'Random Forest' and c > 0:
                cell.text_frame.paragraphs[0].font.bold = True
                cell.text_frame.paragraphs[0].font.color.rgb = GREEN
            if model == 'XGBoost' and c > 0:
                cell.text_frame.paragraphs[0].font.bold = True
                cell.text_frame.paragraphs[0].font.color.rgb = BLUE
    return table


def add_image(slide, image_path, left, top, width, height):
    try:
        slide.shapes.add_picture(str(image_path), left, top, width=width, height=height)
    except Exception:
        panel = add_panel(slide, left, top, width, height)
        text = add_textbox(slide, f'Image: {image_path.name}', left + Inches(0.1), top + Inches(0.1), width - Inches(0.2), Inches(0.3), 9, MUTED)
        return panel, text


def build_deck():
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)

    # 1. Title slide
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_background(slide, BG)
    badge = slide.shapes.add_textbox(Inches(0.8), Inches(0.8), Inches(3.2), Inches(0.5))
    tf = badge.text_frame
    p = tf.paragraphs[0]
    p.text = 'RETAIL INTELLIGENCE'
    p.font.size = Pt(12)
    p.font.bold = True
    p.font.color.rgb = BLUE
    p.alignment = PP_ALIGN.LEFT

    title = slide.shapes.add_textbox(Inches(0.8), Inches(1.4), Inches(11.5), Inches(1.8))
    tf = title.text_frame
    p = tf.paragraphs[0]
    p.text = 'Explainable AI-Based\nRetail Demand Prediction'
    p.font.size = Pt(26)
    p.font.bold = True
    p.font.color.rgb = TEXT
    p.alignment = PP_ALIGN.LEFT

    subtitle = slide.shapes.add_textbox(Inches(0.8), Inches(3.1), Inches(9.0), Inches(0.6))
    tf = subtitle.text_frame
    p = tf.paragraphs[0]
    p.text = 'ML-only presentation: demand forecasting, model comparison, and explainability'
    p.font.size = Pt(16)
    p.font.color.rgb = MUTED

    chips = ['Random Forest • Production', 'Random Forest • Best Test Accuracy', 'SHAP • Explainability', 'FastAPI + React + NestJS']
    x = Inches(0.8)
    for chip in chips:
        shape = slide.shapes.add_shape(1, x, Inches(4.5), Inches(2.1), Inches(0.45))
        shape.fill.solid()
        shape.fill.fore_color.rgb = RGBColor(22, 27, 34)
        shape.line.color.rgb = RGBColor(48, 54, 61)
        tf = shape.text_frame
        p = tf.paragraphs[0]
        p.text = chip
        p.font.size = Pt(11)
        p.font.bold = True
        p.font.color.rgb = BLUE if 'Production' in chip or 'Explainability' in chip else GREEN
        p.alignment = PP_ALIGN.CENTER
        x += Inches(2.3)

    # 2. Problem statement
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_background(slide, BG)
    add_title(slide, 'Problem Statement', 'The retail demand challenge')
    add_bullets(slide, [
        'Retail demand is driven by pricing, promotions, weather, seasonality, competitor activity, and inventory position.',
        'Manual forecasting is slow, inconsistent, and often wrong when conditions change frequently.',
        'The business needs a reliable way to predict expected demand and support inventory decisions before stockouts or overstock occur.',
        'The solution is a supervised regression system that estimates demand and explains the main drivers of each prediction.'
    ], Inches(0.8), Inches(2.0), Inches(11.5), Inches(4.0), font_size=18)
    add_panel(slide, Inches(9.1), Inches(2.0), Inches(3.3), Inches(3.1), title='Key signal sources')
    text_box = slide.shapes.add_textbox(Inches(9.3), Inches(2.6), Inches(2.7), Inches(2.4))
    tf = text_box.text_frame
    for i, item in enumerate(['Price & discount', 'Weather', 'Inventory', 'Competition', 'Product type', 'Location']):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.text = item
        p.font.size = Pt(15)
        p.font.color.rgb = TEXT
        p.bullet = True

    # 3. Dataset overview
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_background(slide, BG)
    add_title(slide, 'Dataset Overview', 'Verified dataset facts — 76,000 records · 2022-01-01 to 2024-01-30')
    add_panel(slide, Inches(0.8), Inches(2.0), Inches(3.8), Inches(3.4), title='Core dataset size')
    add_textbox(slide, '76,000', Inches(1.1), Inches(2.8), Inches(2.8), Inches(0.7), 28, BLUE, True)
    add_textbox(slide, 'rows', Inches(1.5), Inches(3.5), Inches(1.5), Inches(0.4), 16, MUTED)

    add_panel(slide, Inches(4.9), Inches(2.0), Inches(3.8), Inches(3.4), title='Temporal coverage')
    add_textbox(slide, '2022-01-01', Inches(5.2), Inches(2.8), Inches(2.3), Inches(0.5), 18, GREEN, True)
    add_textbox(slide, 'to', Inches(5.7), Inches(3.25), Inches(0.6), Inches(0.3), 12, MUTED)
    add_textbox(slide, '2024-01-30', Inches(5.0), Inches(3.5), Inches(2.7), Inches(0.5), 18, GREEN, True)

    add_panel(slide, Inches(8.9), Inches(2.0), Inches(3.5), Inches(3.4), title='Store & product scope')
    add_textbox(slide, '5 stores', Inches(9.4), Inches(2.8), Inches(2.1), Inches(0.45), 17, BLUE, True)
    add_textbox(slide, '20 products', Inches(9.4), Inches(3.3), Inches(2.1), Inches(0.45), 17, BLUE, True)
    add_textbox(slide, '5 categories', Inches(9.4), Inches(3.8), Inches(2.1), Inches(0.45), 17, BLUE, True)

    add_textbox(slide, 'The dataset was time-ordered and evaluated with a chronological split to avoid future leakage.', Inches(0.8), Inches(5.8), Inches(12.0), Inches(0.8), 16, TEXT)

    # 4. preprocessing
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_background(slide, BG)
    add_title(slide, 'Data Preprocessing & Feature Engineering', 'From raw retail data to ML-ready input matrix')
    add_bullets(slide, [
        'Dropped leakage columns such as Units Sold, Units Ordered, and Date from the modeling matrix.',
        'Converted raw attributes into a consistent feature set: pricing, inventory, promotion, weather, seasonality, and product/store identifiers.',
        'Constructed one-hot encoded categorical variables such as Store ID, Product ID, Region, and Category.',
        'Created derived features such as Effective Price and Competitive Price Difference to reflect real operational signals.'
    ], Inches(0.8), Inches(2.0), Inches(6.7), Inches(3.4), font_size=18)

    left = Inches(7.8)
    panels = [
        ('Numeric features', ['Inventory Level', 'Price', 'Discount', 'Promotion', 'Competitor Pricing', 'Epidemic', 'Year', 'Month', 'DayOfWeek']),
        ('Derived features', ['Effective Price', 'Competitive Price Difference', 'Festival_Period']),
        ('Categorical features', ['Store ID', 'Product ID', 'Category', 'Region', 'Weather Condition', 'Seasonality'])
    ]
    for i, (title, items) in enumerate(panels):
        panel = add_panel(slide, left + Inches(i * 1.7), Inches(2.0), Inches(1.8), Inches(3.6), title=title, title_color=BLUE)
        tf = slide.shapes.add_textbox(left + Inches(i * 1.7) + Inches(0.1), Inches(2.6), Inches(1.6), Inches(2.6)).text_frame
        for idx, item in enumerate(items):
            p = tf.paragraphs[0] if idx == 0 else tf.add_paragraph()
            p.text = item
            p.font.size = Pt(10)
            p.font.color.rgb = TEXT
            p.bullet = True
            p.space_after = Pt(4)

    # 5. regression task and split
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_background(slide, BG)
    add_title(slide, 'Why Supervised Regression?', 'Demand prediction is a continuous-output forecasting task')
    add_textbox(slide, 'Target variable: Demand', Inches(0.8), Inches(2.0), Inches(3.2), Inches(0.5), 18, BLUE, True)
    add_textbox(slide, 'Demand is numeric and measured in units, so regression is the correct learning task rather than classification.', Inches(0.8), Inches(2.5), Inches(11.0), Inches(0.8), 18, TEXT)
    add_textbox(slide, 'For demand forecasting, the model predicts a value y ∈ R rather than a label class.', Inches(0.8), Inches(3.4), Inches(10.5), Inches(0.7), 18, TEXT)
    add_textbox(slide, 'y = f(X)', Inches(1.0), Inches(4.7), Inches(2.2), Inches(0.7), 28, BLUE, True)
    add_panel(slide, Inches(4.5), Inches(4.4), Inches(7.2), Inches(1.5), title='Why time-based validation matters')
    add_textbox(slide, 'A random split would leak future data into training. The project instead uses a chronological 80/20 split.', Inches(4.8), Inches(4.8), Inches(6.2), Inches(0.7), 18, TEXT)

    # 6. train/test split slide
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_background(slide, BG)
    add_title(slide, 'Data Leakage Prevention & Time-Based Validation', 'Chronological split · Leakage exclusions')
    add_bullets(slide, [
        'Rows were ordered chronologically from January 2022 to January 2024.',
        'The first 80% of observations were used for training and the final 20% for testing.',
        'Leakage variables such as Units Sold and Units Ordered were excluded from the model input matrix.',
        'This preserves realistic forecasting conditions and avoids over-optimistic validation.'
    ], Inches(0.8), Inches(2.0), Inches(7.4), Inches(3.3), font_size=18)
    add_panel(slide, Inches(8.8), Inches(2.0), Inches(3.6), Inches(3.2), title='Split summary')
    tf = slide.shapes.add_textbox(Inches(9.2), Inches(2.7), Inches(2.8), Inches(2.2)).text_frame
    lines = ['Training: 60,800', 'Testing: 15,200', 'Split: 80/20', 'Period: 2022–2024']
    for idx, line in enumerate(lines):
        p = tf.paragraphs[0] if idx == 0 else tf.add_paragraph()
        p.text = line
        p.font.size = Pt(16 if idx == 0 else 14)
        p.font.color.rgb = GREEN if idx == 0 else TEXT
        p.bullet = True

    # 7. models investigated
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_background(slide, BG)
    add_title(slide, 'Regression Models Investigated', 'Four successfully evaluated · One failed due to runtime')
    models = [
        ('Linear Regression', 'Fast and interpretable baseline; weak nonlinear capture', 'Baseline model'),
        ('Decision Tree', 'Captures nonlinear thresholds but prone to overfitting', 'Tree model'),
        ('Random Forest', 'Strong ensemble performance and robust generalization', 'Deployed model'),
        ('XGBoost', 'Gradient-boosted tree retained for model comparison', 'Comparison model')
    ]
    x_pos = [Inches(0.8), Inches(3.7), Inches(6.6), Inches(9.5)]
    for i, (name, desc, badge) in enumerate(models):
        panel = add_panel(slide, x_pos[i], Inches(2.0), Inches(2.6), Inches(3.8), title=badge, title_color=BLUE)
        text = slide.shapes.add_textbox(x_pos[i] + Inches(0.18), Inches(2.6), Inches(2.25), Inches(2.4)).text_frame
        p = text.paragraphs[0]
        p.text = name
        p.font.size = Pt(16)
        p.font.bold = True
        p.font.color.rgb = TEXT
        p = text.add_paragraph()
        p.text = desc
        p.font.size = Pt(11)
        p.font.color.rgb = MUTED

    # 8. evaluation results
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_background(slide, BG)
    add_title(slide, 'Model Evaluation Results', 'Verified metrics from chronological 80/20 held-out test set')
    metrics = json.loads((ML_DIR / 'results' / 'model_metrics.json').read_text())
    add_metric_table(slide, metrics)
    note = add_textbox(slide, 'Best test performance: Random Forest (R² = 0.8461, RMSE = 17.29, MAE = 11.45)', Inches(0.8), Inches(6.0), Inches(11.5), Inches(0.4), 16, GREEN, True)

    # 9. actual vs predicted slide
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_background(slide, BG)
    add_title(slide, 'Actual vs Predicted Demand', 'Random Forest and XGBoost comparison')
    add_image(slide, GRAPHS_DIR / 'actual_vs_predicted_random_forest.png', Inches(0.7), Inches(1.85), Inches(5.7), Inches(4.5))
    add_image(slide, GRAPHS_DIR / 'actual_vs_predicted_xgboost.png', Inches(6.9), Inches(1.85), Inches(5.7), Inches(4.5))

    # 10. residual analysis slide
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_background(slide, BG)
    add_title(slide, 'Residual Analysis', 'Residual = Actual Demand − Predicted Demand')
    add_image(slide, GRAPHS_DIR / 'residual_random_forest.png', Inches(0.7), Inches(1.9), Inches(5.8), Inches(4.6))
    add_image(slide, GRAPHS_DIR / 'residual_xgboost.png', Inches(6.9), Inches(1.9), Inches(5.8), Inches(4.6))

    # 11. Random Forest production model
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_background(slide, BG)
    add_title(slide, 'Random Forest — Production Model', 'Deployed configuration & system integration')
    add_bullets(slide, [
        'The live API loads the trained Random Forest regressor for production demand predictions.',
        'The backend sends a schema-aligned request to the Python ML service, then computes inventory recommendations.',
        'The same 54 schema-ordered features are used for prediction and local SHAP explanations.',
        'SHAP TreeExplainer returns actual feature contributions for each live prediction.'
    ], Inches(0.8), Inches(2.0), Inches(6.7), Inches(2.8), font_size=17)
    add_image(slide, GRAPHS_DIR / 'shap_feature_importance.png', Inches(7.8), Inches(2.0), Inches(4.7), Inches(3.5))
    add_textbox(slide, 'Production model: Random Forest', Inches(0.8), Inches(5.2), Inches(4.0), Inches(0.4), 16, BLUE, True)

    # 12. SHAP explainability
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_background(slide, BG)
    add_title(slide, 'Explainable AI — SHAP Analysis', 'Random Forest feature contributions for live predictions')
    add_image(slide, GRAPHS_DIR / 'shap_summary.png', Inches(0.7), Inches(2.0), Inches(4.0), Inches(3.4))
    add_image(slide, GRAPHS_DIR / 'shap_waterfall_sample.png', Inches(4.8), Inches(2.0), Inches(3.7), Inches(3.4))
    add_image(slide, GRAPHS_DIR / 'shap_feature_importance.png', Inches(8.8), Inches(2.0), Inches(3.6), Inches(3.4))
    add_textbox(slide, 'SHAP helps answer: which features pushed this demand forecast up or down?', Inches(0.8), Inches(5.9), Inches(11.7), Inches(0.5), 18, TEXT)

    # 13. inventory decision support
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_background(slide, BG)
    add_title(slide, 'Inventory Decision Support & System Architecture', 'From ML prediction to operational inventory recommendation')
    add_bullets(slide, [
        'The predicted demand is combined with current inventory and a safety-stock buffer to estimate required order quantity.',
        'Recommended inventory states are classified as Healthy Stock, Low Stock, Reorder Recommended, or Overstock.',
        'This lets the dashboard support operational decisions at product-store level rather than just showing raw model output.',
        'The system links prediction, optimization, and business action in a single workflow.'
    ], Inches(0.8), Inches(2.0), Inches(6.7), Inches(3.1), font_size=17)
    add_panel(slide, Inches(7.8), Inches(2.0), Inches(4.6), Inches(3.0), title='Decision logic')
    tf = slide.shapes.add_textbox(Inches(8.1), Inches(2.55), Inches(4.1), Inches(2.2)).text_frame
    for idx, line in enumerate(['Predicted Demand', 'Current Inventory', 'Safety Stock', 'Recommended Order']):
        p = tf.paragraphs[0] if idx == 0 else tf.add_paragraph()
        p.text = line
        p.font.size = Pt(16)
        p.font.color.rgb = BLUE if idx == 3 else TEXT
        p.bullet = True

    prs.save(OUTFILE)
    print(f'Created: {OUTFILE}')


if __name__ == '__main__':
    build_deck()

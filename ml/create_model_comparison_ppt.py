from pathlib import Path
import json
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.enum.text import PP_ALIGN
from pptx.dml.color import RGBColor

ROOT = Path(__file__).resolve().parent.parent
ML_DIR = ROOT / 'ml'
GRAPHS_DIR = ML_DIR / 'results' / 'graphs'
OUTFILE = ROOT / 'Retail_Intelligence_Model_Comparison_Deck.pptx'

BG = RGBColor(13, 17, 23)
PANEL = RGBColor(22, 27, 34)
TEXT = RGBColor(230, 237, 243)
MUTED = RGBColor(139, 148, 158)
BLUE = RGBColor(88, 166, 255)
GREEN = RGBColor(63, 185, 80)
ORANGE = RGBColor(210, 153, 45)
RED = RGBColor(248, 81, 73)


def set_bg(slide):
    fill = slide.background.fill
    fill.solid()
    fill.fore_color.rgb = BG


def title(slide, text, subtitle=''):
    box = slide.shapes.add_textbox(Inches(0.6), Inches(0.45), Inches(12.0), Inches(0.7))
    tf = box.text_frame
    p = tf.paragraphs[0]
    p.text = text
    p.font.size = Pt(24)
    p.font.bold = True
    p.font.color.rgb = BLUE
    p.alignment = PP_ALIGN.LEFT

    if subtitle:
        sbox = slide.shapes.add_textbox(Inches(0.6), Inches(1.05), Inches(12.0), Inches(0.35))
        stf = sbox.text_frame
        sp = stf.paragraphs[0]
        sp.text = subtitle
        sp.font.size = Pt(11)
        sp.font.color.rgb = MUTED

    line = slide.shapes.add_shape(1, Inches(0.6), Inches(1.45), Inches(1.2), Inches(0.05))
    line.fill.solid()
    line.fill.fore_color.rgb = BLUE
    line.line.fill.background()


def panel(slide, left, top, width, height, title, title_color=BLUE):
    shape = slide.shapes.add_shape(1, left, top, width, height)
    shape.fill.solid()
    shape.fill.fore_color.rgb = PANEL
    shape.line.color.rgb = RGBColor(48, 54, 61)
    shape.line.width = 1
    tbox = slide.shapes.add_textbox(left + Inches(0.15), top + Inches(0.1), width - Inches(0.3), Inches(0.28))
    tf = tbox.text_frame
    p = tf.paragraphs[0]
    p.text = title
    p.font.size = Pt(11)
    p.font.bold = True
    p.font.color.rgb = title_color
    return shape


def add_metric_table(slide, metrics):
    table = slide.shapes.add_table(5, 4, Inches(0.7), Inches(2.0), Inches(12.0), Inches(3.3)).table
    headers = ['Model', 'MAE', 'RMSE', 'R²']
    for c, h in enumerate(headers):
        cell = table.cell(0, c)
        cell.text = h
        cell.text_frame.paragraphs[0].font.size = Pt(12)
        cell.text_frame.paragraphs[0].font.bold = True
        cell.text_frame.paragraphs[0].font.color.rgb = MUTED
        cell.fill.solid()
        cell.fill.fore_color.rgb = PANEL

    for r, (model, vals) in enumerate(metrics.items(), start=1):
        for c, val in enumerate([model, vals['MAE'], vals['RMSE'], vals['R2']]):
            cell = table.cell(r, c)
            if c == 0:
                text = model
            else:
                text = f'{float(val):.4f}'
            cell.text = text
            cell.text_frame.paragraphs[0].font.size = Pt(11)
            cell.text_frame.paragraphs[0].font.color.rgb = TEXT
            if model == 'Random Forest' and c > 0:
                cell.text_frame.paragraphs[0].font.bold = True
                cell.text_frame.paragraphs[0].font.color.rgb = GREEN
            if model == 'XGBoost' and c > 0:
                cell.text_frame.paragraphs[0].font.bold = True
                cell.text_frame.paragraphs[0].font.color.rgb = BLUE


def add_image(slide, path, left, top, width, height):
    slide.shapes.add_picture(str(path), left, top, width=width, height=height)


def build():
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    metrics = json.loads((ML_DIR / 'results' / 'model_metrics.json').read_text())

    # Slide 1 - Title
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_bg(slide)
    box = slide.shapes.add_textbox(Inches(0.8), Inches(0.8), Inches(9.0), Inches(0.6))
    tf = box.text_frame
    p = tf.paragraphs[0]
    p.text = 'RETAIL DEMAND FORECASTING'
    p.font.size = Pt(16)
    p.font.bold = True
    p.font.color.rgb = BLUE

    t = slide.shapes.add_textbox(Inches(0.8), Inches(1.6), Inches(11.5), Inches(1.6))
    tf = t.text_frame
    p = tf.paragraphs[0]
    p.text = 'Machine Learning Model Comparison'
    p.font.size = Pt(26)
    p.font.bold = True
    p.font.color.rgb = TEXT

    b = slide.shapes.add_textbox(Inches(0.8), Inches(3.2), Inches(10.0), Inches(0.8))
    tf = b.text_frame
    p = tf.paragraphs[0]
    p.text = 'Comparing Linear Regression, Decision Tree, Random Forest, and XGBoost using a time-based 80/20 split'
    p.font.size = Pt(16)
    p.font.color.rgb = MUTED

    chips = ['Random Forest', 'XGBoost', 'Decision Tree', 'Linear Regression']
    x = Inches(0.8)
    for chip in chips:
        sh = slide.shapes.add_shape(1, x, Inches(4.7), Inches(2.1), Inches(0.5))
        sh.fill.solid()
        sh.fill.fore_color.rgb = PANEL
        sh.line.color.rgb = RGBColor(48, 54, 61)
        tf = sh.text_frame
        p = tf.paragraphs[0]
        p.text = chip
        p.font.size = Pt(12)
        p.font.bold = True
        p.font.color.rgb = BLUE if chip in ['Random Forest', 'XGBoost'] else TEXT
        p.alignment = PP_ALIGN.CENTER
        x += Inches(2.3)

    # Slide 2 - Metrics table
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_bg(slide)
    title(slide, 'Model Performance Summary', 'Lower MAE/RMSE is better; higher R² is better')
    add_metric_table(slide, metrics)
    note = slide.shapes.add_textbox(Inches(0.8), Inches(6.05), Inches(11.5), Inches(0.5))
    tf = note.text_frame
    p = tf.paragraphs[0]
    p.text = 'Best overall test performance: Random Forest (R² = 0.8461, MAE = 11.45, RMSE = 17.29)'
    p.font.size = Pt(16)
    p.font.bold = True
    p.font.color.rgb = GREEN

    # Slide 3 - Scatter plots all models
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_bg(slide)
    title(slide, 'Actual vs Predicted Demand', 'Model comparison plots on the held-out test set')
    add_image(slide, GRAPHS_DIR / 'actual_vs_predicted_linear_regression.png', Inches(0.5), Inches(1.9), Inches(5.8), Inches(2.5))
    add_image(slide, GRAPHS_DIR / 'actual_vs_predicted_decision_tree.png', Inches(6.7), Inches(1.9), Inches(5.8), Inches(2.5))
    add_image(slide, GRAPHS_DIR / 'actual_vs_predicted_random_forest.png', Inches(0.5), Inches(4.6), Inches(5.8), Inches(2.5))
    add_image(slide, GRAPHS_DIR / 'actual_vs_predicted_xgboost.png', Inches(6.7), Inches(4.6), Inches(5.8), Inches(2.5))

    # Slide 4 - Why Random Forest was selected
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_bg(slide)
    title(slide, 'Why Random Forest Was Selected', 'Best-performing model for this forecasting task')
    panel(slide, Inches(0.8), Inches(2.0), Inches(5.6), Inches(3.2), 'Key reason')
    box = slide.shapes.add_textbox(Inches(1.1), Inches(2.7), Inches(4.8), Inches(2.2))
    tf = box.text_frame
    lines = [
        'Random Forest has the lowest MAE (11.45), lowest RMSE (17.29), and highest R² (0.8461).',
        'This means it makes the most accurate demand estimates on unseen retail data.',
        'It also handles nonlinear demand patterns better than Linear Regression and remains more stable than a single Decision Tree.'
    ]
    for i, line in enumerate(lines):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.text = line
        p.font.size = Pt(17)
        p.font.color.rgb = TEXT
        p.bullet = True
        p.space_after = Pt(8)

    panel(slide, Inches(6.8), Inches(2.0), Inches(5.7), Inches(3.2), 'Metric comparison')
    metrics_box = slide.shapes.add_textbox(Inches(7.1), Inches(2.7), Inches(5.1), Inches(2.2))
    tf = metrics_box.text_frame
    for i, (model, vals) in enumerate(metrics.items()):
        label = model
        value = f'MAE {vals["MAE"]:.2f} | RMSE {vals["RMSE"]:.2f} | R² {vals["R2"]:.3f}'
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.text = f'{label}: {value}'
        p.font.size = Pt(15)
        p.font.color.rgb = GREEN if model == 'Random Forest' else TEXT
        p.bullet = True

    # Slide 5 - Final note / model choice narrative
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_bg(slide)
    title(slide, 'Final Evaluation', 'Why this model is the best fit for the project')
    panel(slide, Inches(0.8), Inches(1.9), Inches(11.7), Inches(3.5), 'Decision summary', BLUE)
    box = slide.shapes.add_textbox(Inches(1.2), Inches(2.7), Inches(10.8), Inches(2.4))
    tf = box.text_frame
    lines = [
        'Random Forest had the strongest generalization to unseen data, which is the most important requirement in forecasting.',
        'It delivered the highest explanatory power (R²), while also minimizing prediction error (MAE and RMSE).',
        'This makes it the ideal model to present when comparing several ML candidates and justifying the final deployment choice.'
    ]
    for i, line in enumerate(lines):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.text = line
        p.font.size = Pt(18)
        p.font.color.rgb = TEXT
        p.bullet = True
        p.space_after = Pt(10)

    prs.save(OUTFILE)
    print(f'Created: {OUTFILE}')


if __name__ == '__main__':
    build()

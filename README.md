# RefurbIQ

**Refurbished Product Review Intelligence** — an AI-powered application that analyzes reviews of refurbished electronic products using BERT-based Aspect-Based Sentiment Analysis (ABSA) and produces transparent, evidence-based **buying recommendations** across Indian refurbished-product platforms.

RefurbIQ doesn't just classify reviews as positive or negative. It identifies **what aspect** a customer is talking about (battery, display, delivery, trust, etc.), **how they feel** about it, and then answers the question buyers actually ask: **"Where should I buy this refurbished product?"**

---

## 1. Project Purpose

Buyers of refurbished electronics rely heavily on reviews, but reading hundreds of them across multiple platforms is impractical. RefurbIQ automatically:

- Identifies the product aspect being discussed (13 aspects: Condition, Battery, Performance, Display, Camera, Accessories, Packaging, Delivery, Seller Service, Return/Refund, Price/Value, Repair/Refurbishment, Trust/Authenticity)
- Classifies the sentiment toward each aspect (Positive / Neutral / Negative)
- Measures how frequently each aspect appears and which aspects generate the most negative sentiment
- Compares platforms (Cashify, Amazon Renewed, Flipkart Refurbished, OLX, Budli) using a multi-factor recommendation score
- Explains *why* one platform ranks above another
- Generates simple, data-driven insights

Supported categories: **Refurbished Phones**, **Refurbished Laptops**, and **Refurbished DSLR Cameras**. Country scope: **India**.

---

## 2. Architecture

```
Review CSV
   ↓
Preprocessing  (src/preprocessing.py)
   ↓
Aspect Identification  (keyword vocabulary — src/absa.py)
   ↓
BERT Sentiment Classification  (Hugging Face Transformers)
   ↓
ABSA Results  (data/processed/absa_results.csv)
   ↓
Analytics  (src/analytics.py)
   ↓
Recommendation Engine  (src/recommendation.py)
   ↓
Streamlit Dashboard + Plotly Charts  (app.py)
```

The ML layer and the recommendation engine are strictly separated: the engine consumes validated aspect/sentiment results only — never raw model confidences. The Streamlit app calls reusable functions from `src/` and contains no ML logic.

---

## 3. Dataset Format

Place a CSV in `data/raw/` (a sample `reviews.csv` with 1,500 reviews is included). Supported columns:

| Column | Required | Example |
| --- | --- | --- |
| `review_id` | no | 1 |
| `review_text` | **yes** | "The phone looks almost new but the battery drains quickly" |
| `category` | **yes** | Phone / Laptop / Camera |
| `product_name` | no | iPhone 13 |
| `brand` | no | Apple |
| `rating` | no | 4 |
| `platform` | no | Cashify |
| `seller` | no | Cashify Certified |
| `country` | no | India |
| `review_date` | no | 2026-09-20 |

The app works even when optional columns are missing — related charts and recommendation features are hidden or degraded gracefully. When individual `seller` data is present, seller-level sentiment is shown separately and is never inferred from platform-level sentiment.

> The bundled dataset is **synthetic sample data** for demonstration. Recommendations shown by the app are based on analyzed review evidence, not on live marketplace data.

---

## 4. Installation

```bash
cd refurbiq   # or wherever you cloned the project

python3 -m venv .venv
source .venv/bin/activate       # Windows: .venv\Scripts\activate

# CPU-only PyTorch keeps the install light; drop the index flag if you have a GPU
pip install torch --index-url https://download.pytorch.org/whl/cpu
pip install -r requirements.txt
```

> The sentiment model is downloaded automatically from Hugging Face on first run, so an internet connection is needed once. A fine-tuned checkpoint placed in `models/finetuned_distilbert/` is picked up automatically instead.

---

## 5. Running the Application

```bash
streamlit run app.py
```

Then open http://localhost:8501 in your browser.

The app has eight sections (tabs):

- **Overview** — KPI cards + key insights
- **Upload Reviews** — upload a CSV, see a summary, click *Analyze Reviews*
- **Review Analyzer** — type any single review and get instant aspect-level sentiment
- **Analytics Dashboard** — interactive Plotly charts (sentiment distribution, aspect frequency, sentiment by aspect/category/platform/country) plus automated insights
- **Compare Platforms** — select a product and compare platforms on sentiment %, review volume, and score; includes "Best for X" quick filters (Best Battery, Best Value, Best Customer Service, Most Trusted, …)
- **Best Place to Buy** — recommendation card with confidence level, supporting factors, and things to check before purchasing
- **Explain Recommendation** — factor-by-factor breakdown of why one platform ranks above another
- **Methodology** — transparent scoring formula with configurable weights and minimum-review threshold

---

## 6. ML Pipeline

1. **Preprocessing** — loads the CSV, validates required columns, removes empty and duplicate reviews, fills missing values. Text is kept in natural language (no stemming/aggressive stopword removal) because BERT expects natural sentences.
2. **Aspect identification** — a controlled keyword vocabulary detects which of the 13 aspects are mentioned. Isolated in `ABSAEngine.extract_aspects()` so it can be replaced by a fine-tuned aspect-extraction model later.
3. **Sentiment classification** — a BERT-family model classifies sentiment, mapped to Positive / Neutral / Negative with a confidence score.
4. **Analytics** — aggregates aspect frequencies and sentiment distributions, then generates insights strictly from the computed data.
5. **Recommendation engine** — consumes the validated ABSA results and produces platform scores.

### Recommendation methodology

For each product × platform combination the engine computes sub-scores (0–10) from sentiment distributions:

```
sub-score = (positive% × 1.0 + neutral% × 0.5 + negative% × 0.0) × 10

Overall Score =
    Sentiment Score          × 0.25
  + Product Quality Score    × 0.25   (Condition, Battery, Performance, Display, Camera)
  + Service Score            × 0.15   (Seller Service, Delivery, Packaging)
  + Value-for-Money Score    × 0.15   (Price/Value)
  + Trust Score              × 0.10   (Trust/Authenticity, Repair/Refurbishment)
  + Return/Refund Score      × 0.10   (Return/Refund)
```

Weights and the minimum-review threshold are configurable in the **Methodology** tab. Platforms with fewer than the threshold of unique reviews are excluded from ranking — the app never claims a winner on a tiny sample.

Confidence levels:

- **HIGH** — large review sample with consistent sentiment
- **MEDIUM** — moderate sample or some conflicting evidence
- **LOW** — small sample; no recommendation is issued

---

## 7. Current Limitations

- Aspect identification is keyword-based, not a trained sequence-labeling model
- Sentiment is classified on the full review rather than on aspect-specific text spans
- Only 3-class sentiment (no fine-grained ratings prediction)
- The bundled dataset is synthetic and for demonstration only — no live marketplace data is used
- Recommendations reflect historical review sentiment, not current prices, stock, or warranty terms
- No authentication, payments, database, or deployment infrastructure

---

## 8. Future Improvements

- Fine-tuned aspect extraction model to replace keyword matching
- Span-level sentiment classification per aspect
- TF-IDF baselines (Logistic Regression, Naive Bayes, Linear SVM) for model comparison
- LLM second-stage analysis for ambiguous/mixed reviews
- More product categories and marketplace integrations where permitted
- Refurbished Product Risk Index, product comparison, buyer inspection checklist
- Backend: Streamlit → FastAPI → Python ML Engine → PostgreSQL

---

## 9. Website Frontend (`frontend/`)

A React + Vite + Tailwind single-page site presents the project: home with
stat cards, a five-step "How it works" section, the Streamlit app embedded in
an iframe, interactive result charts (Recharts), and methodology &
limitations. Every number on the site is exported from the project's computed
outputs — nothing is typed by hand.

### Local development

```bash
# 1. Export the latest numbers into frontend/public/data/*.json
python frontend/scripts/export_data.py

# 2. Run the Streamlit app (the Live demo tab iframes it)
streamlit run app.py

# 3. In another terminal, run the frontend dev server
cd refurbiq/frontend
npm install          # first time only
cp .env.example .env # points VITE_STREAMLIT_URL at http://localhost:8501
npm run dev          # opens http://localhost:5173
```

### Build

```bash
cd refurbiq/frontend
npm run build        # output in frontend/dist/
npm run preview      # serve the production build locally
```

### Deployment

**Streamlit app — Streamlit Community Cloud**

1. Push this repo to GitHub (done: `Saket-code40/refurbiq`).
2. Go to https://share.streamlit.io → *New app* → pick the repo, branch
   `main`, main file `app.py`.
3. Python version: 3.11 (or 3.12); requirements file: `requirements.txt`.
4. Deploy. When it is live, note the URL
   (`https://<account>-refurbiq.streamlit.app`).

**Frontend — Vercel / Netlify / GitHub Pages**

- Vercel: import the repo, set *Root Directory* to `frontend`, framework
  preset *Vite*, build command `npm run build`, output directory `dist`.
  Add environment variable `VITE_STREAMLIT_URL` = your Streamlit Cloud URL.
- Netlify: same settings under *Build settings*; add the same env var.
- GitHub Pages: `npm run build` and publish `frontend/dist/`
  (`base: "./"` keeps relative asset paths working).

The env var is baked in at build time, so redeploy the frontend whenever the
Streamlit URL changes.

### If the iframe is blocked

- Streamlit Cloud does not send `X-Frame-Options` by default, so embedding
  works. If you self-host Streamlit behind a proxy that does send it, remove
  or relax that header for your frontend origin.
- Verify the plain URL loads first: open the Streamlit URL in its own tab.
  Free Streamlit Cloud instances sleep after inactivity — the first embedded
  load can take a minute; the site shows a spinner meanwhile.
- Mixed content: serve both sites over HTTPS.
- Worst case, the "Open in new tab" fallback link on the Live demo section
  always works.

### Data export

`frontend/scripts/export_data.py` reads the project outputs
(`research/tables/*.csv`, `research/data/*.json`, `research/data/aspect_annotations.csv`,
`data/raw/reviews.csv`) and writes
`frontend/public/data/{stats,models,aspect_sentiment,heatmap}.json`. Any value
it cannot find is written as `"N/A"` rather than invented. Re-run it after any
retraining or dataset change, then rebuild the frontend.

---

## Project Structure

```
refurbiq/
├── data/
│   ├── raw/
│   │   └── reviews.csv            # sample input dataset (1,500 reviews)
│   └── processed/
│       └── absa_results.csv       # generated by analysis
├── models/
│   └── finetuned_distilbert/      # local fine-tuned model
├── notebooks/
│   ├── 01_data_exploration.ipynb
│   ├── 02_baseline.ipynb          # (planned TF-IDF baselines)
│   └── 03_bert_absa.ipynb
├── src/
│   ├── preprocessing.py           # CSV loading & cleaning
│   ├── absa.py                    # aspect detection + BERT sentiment
│   ├── analytics.py               # statistics & insights
│   └── recommendation.py          # multi-factor platform recommendation engine
├── app.py                         # Streamlit UI (8 tabs)
├── frontend/                      # React + Vite + Tailwind website
│   ├── scripts/export_data.py     # exports computed outputs to JSON
│   ├── public/data/               # generated: stats/models/aspect/heatmap
│   └── src/                       # site components (hero, demo, results…)
├── .streamlit/config.toml         # Streamlit theme (matches the site)
├── requirements.txt
└── README.md
```
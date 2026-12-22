"""Export the project's computed outputs as small JSON files for the static site.

Every number on the site comes from the project's own output files —
nothing is typed by hand. Re-run whenever the research outputs change:

    .venv/bin/python3 frontend/scripts/export_data.py

Writes into frontend/public/data/:
    products.json           product list with derived search keywords
    verdicts/<slug>.json    per-product platform verdicts from the synthetic
                            corpus (source "demo") plus a separate real-review
                            aspect check (source "real") — never mixed
    reviews_sample.json     <=3 short snippets per platform x aspect
    model_results.json      model comparison read from research/tables and the
                            metrics JSON files
    analyzer.json           TF-IDF + Logistic Regression weights for the
                            in-browser analyzer (unigrams, top-1500 features,
                            int8-quantized) plus the 13-aspect keyword map

Uses only pandas, numpy and scikit-learn. Nothing from models/ or the raw
review datasets is copied into the site — only small derived numbers and
short snippets.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score

ROOT = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(ROOT))

from src.absa import ASPECT_KEYWORDS  # noqa: E402
from src.recommendation import (  # noqa: E402
    buying_recommendation,
    compute_platform_scores,
    compute_sentiment_score,
)

RAW = ROOT / "data" / "raw" / "reviews.csv"
ABSA = ROOT / "data" / "processed" / "absa_results.csv"
RESEARCH_DATA = ROOT / "research" / "data"
TABLES = ROOT / "research" / "tables"
OUT = ROOT / "frontend" / "public" / "data"

ASPECTS_13 = list(ASPECT_KEYWORDS)
MAX_SNIPPETS = 3
MAX_SNIPPET_LEN = 120
MAX_FEATURES = 20_000
TOP_FEATURES = 1_500
SEED = 42
BUDGET_KB = 1000

# Old single-page exports, removed once the new files are written.
LEGACY_FILES = ["stats.json", "models.json", "aspect_sentiment.json", "heatmap.json"]


# --- helpers -----------------------------------------------------------------

def slugify(name: str) -> str:
    return re.sub(r"-+", "-", re.sub(r"[^a-z0-9]+", "-", name.lower())).strip("-")


def r2(x):
    """Round a score to 2 decimals; pass None through unchanged."""
    return None if x is None else round(float(x), 2)


def dump(path: Path, payload) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(payload, separators=(",", ":"), ensure_ascii=False) + "\n",
        encoding="utf-8",
    )


# --- 1. products -------------------------------------------------------------

def build_products(raw: pd.DataFrame) -> list:
    products = []
    for row in raw.drop_duplicates(["product_name", "brand", "category"]).itertuples():
        name, brand, category = row.product_name, row.brand, row.category
        keywords = sorted(
            {name.lower(), brand.lower(), category.lower()}
            | {t for t in re.split(r"\s+", name.lower()) if len(t) > 1}
        )
        # Review count and platform list for the search index.
        subset = raw[raw.product_name == name]
        n_reviews = int(subset.review_id.nunique())
        platforms = sorted(subset.platform.dropna().unique().tolist())
        products.append(
            {
                "id": slugify(name),
                "name": name,
                "brand": brand,
                "category": category,
                "keywords": keywords,
                "reviews": n_reviews,
                "platforms": platforms,
                "source": "demo",
            }
        )
    return sorted(products, key=lambda p: p["name"])


# --- 2. verdicts ---------------------------------------------------------------

def build_real_check(real_ann: pd.DataFrame) -> dict:
    """Aspect-level net sentiment from the pre-analyzed real Amazon reviews.

    Kept strictly separate from the demo-platform rankings.
    """
    aspects = {}
    sub = real_ann[real_ann.aspect.isin(ASPECTS_13)]
    for aspect, g in sub.groupby("aspect"):
        n = len(g)
        pos = int((g.human_sentiment == "positive").sum())
        neg = int((g.human_sentiment == "negative").sum())
        aspects[aspect] = {
            "mentions": n,
            "positive": pos,
            "negative": neg,
            "neutral": n - pos - neg,
            "net": r2((pos - neg) / n * 100),
        }
    return {
        "source": "real",
        "data_origin": str(real_ann.data_origin.iloc[0]),
        "reviews_with_annotations": int(real_ann.review_id.nunique()),
        "aspects": aspects,
    }


def build_verdicts(absa_df: pd.DataFrame, real_check: dict, products: list) -> None:
    vdir = OUT / "verdicts"
    if vdir.exists():
        for stale in vdir.glob("*.json"):
            stale.unlink()

    for p in products:
        df = absa_df[absa_df.product_name == p["name"]]
        scores = compute_platform_scores(df)
        rec = buying_recommendation(df)

        platforms = []
        for row in scores.to_dict("records"):
            plat_rows = df[df.platform == row["platform"]]
            aspect_scores = {}
            for aspect in ASPECTS_13:
                rows = plat_rows[plat_rows.aspect == aspect]
                aspect_scores[aspect] = (
                    r2(compute_sentiment_score(rows["sentiment"])) if len(rows) else None
                )
            platforms.append(
                {
                    "platform": row["platform"],
                    "source": "demo",
                    "overall": r2(row["overall"]),
                    "reviews": int(row["reviews"]),
                    "confidence": row["confidence"],
                    "positive_pct": r2(row["positive_pct"]),
                    "negative_pct": r2(row["negative_pct"]),
                    "aspects": aspect_scores,
                }
            )
        platforms.sort(key=lambda x: -(x["overall"] or 0))

        payload = {
            "product": p,
            "winner": rec["recommended"],  # None when confidence is LOW
            "confidence": rec["confidence"],
            "reasons": rec["why"][:3],
            "warnings": rec["warnings"],
            "runner_up": rec["runner_up"],
            "reviews_analyzed": int(rec["reviews_analyzed"]),
            "platforms": platforms,
            "real_check": real_check,
        }
        dump(vdir / f"{p['id']}.json", payload)


# --- 3. reviews_sample ----------------------------------------------------------

def build_reviews_sample() -> None:
    ann = pd.read_csv(RESEARCH_DATA / "aspect_annotations.csv")
    rev = pd.read_csv(RESEARCH_DATA / "reviews.csv")[["review_id", "marketplace"]]
    demo = ann.merge(rev, on="review_id", how="left", validate="many_to_one")
    demo = demo[demo.aspect.isin(ASPECTS_13)]
    demo = demo[demo.evidence_phrase.str.len() <= MAX_SNIPPET_LEN]

    real_ann = pd.read_csv(RESEARCH_DATA / "real" / "real_aspect_annotations.csv")
    real_rev = pd.read_csv(RESEARCH_DATA / "real" / "real_reviews_sample.csv")[
        ["review_id", "review_text"]
    ]
    real = real_ann.merge(real_rev, on="review_id", how="left", validate="many_to_one")
    real = real[real.aspect.isin(ASPECTS_13)]
    real = real[real.review_text.str.len() <= MAX_SNIPPET_LEN]

    platforms: dict = {}
    demo = demo.sort_values("annotation_id")
    for (marketplace, aspect), g in demo.groupby(["marketplace", "aspect"]):
        entries = platforms.setdefault(marketplace, [])
        for row in g.head(MAX_SNIPPETS).itertuples():
            entries.append(
                {
                    "aspect": aspect,
                    "text": row.evidence_phrase,
                    "sentiment": row.sentiment,
                    "source": "demo",
                }
            )

    # Real reviews carry no marketplace column; data_origin identifies them
    # as Amazon reviews, so they are grouped under "Amazon" with source "real".
    entries = platforms.setdefault("Amazon", [])
    for aspect, g in real.sort_values("review_id").groupby("aspect"):
        for row in g.head(MAX_SNIPPETS).itertuples():
            entries.append(
                {
                    "aspect": aspect,
                    "text": row.review_text,
                    "sentiment": row.human_sentiment,
                    "source": "real",
                }
            )

    dump(OUT / "reviews_sample.json", {"platforms": platforms})


# --- 4. model_results -------------------------------------------------------------

def build_model_results() -> dict:
    perf = pd.read_csv(TABLES / "table3_model_performance.csv")
    recall = pd.read_csv(TABLES / "table4_class_specific_recall.csv")
    with (RESEARCH_DATA / "traditional_metrics.json").open() as f:
        trad = json.load(f)

    models = [
        {
            "model": row["Model"],
            "accuracy": float(row["Accuracy"]),
            "macro_precision": float(row["Macro precision"]),
            "macro_recall": float(row["Macro recall"]),
            "macro_f1": float(row["Macro F1-score"]),
        }
        for row in perf.to_dict("records")
    ]
    class_recall = [
        {
            "model": row["Model"],
            "positive_recall": float(row["Positive recall"]),
            "negative_recall": float(row["Negative recall"]),
            "neutral_recall": float(row["Neutral recall"]),
            "test_support": row["Test support (pos/neg/neu)"],
        }
        for row in recall.to_dict("records")
    ]

    payload = {
        "models": models,
        "class_recall": class_recall,
        "training": {
            "seed": trad["seed"],
            "unit_of_analysis": trad["unit_of_analysis"],
            "split": trad["split"],
            "vectorizer": trad["vectorizer"],
            "label_set": trad["label_set"],
            "provenance": trad["provenance"],
            "logistic_regression_C": trad["models"]["Logistic Regression"]["chosen_C"],
        },
    }
    dump(OUT / "model_results.json", payload)
    return trad


# --- 5. analyzer -------------------------------------------------------------------

def build_analyzer(trad: dict) -> None:
    """Train the small in-browser model and export quantized weights.

    Reuses the persisted review-level split (split_assignment.csv, seed 42)
    so the test partition is identical to the paper's protocol.
    """
    ann = pd.read_csv(RESEARCH_DATA / "aspect_annotations.csv")
    split = pd.read_csv(RESEARCH_DATA / "split_assignment.csv")
    df = ann.merge(
        split[["annotation_id", "partition"]], on="annotation_id", validate="one_to_one"
    )
    assert len(df) == len(ann), "split_assignment.csv does not cover all annotations"

    train = df[df.partition == "train"]
    test = df[df.partition == "test"]

    vec = TfidfVectorizer(
        lowercase=True, ngram_range=(1, 1), max_features=MAX_FEATURES,
        sublinear_tf=True, norm=None,
    )
    X_train = vec.fit_transform(train.evidence_phrase)
    X_test = vec.transform(test.evidence_phrase)

    C = trad["models"]["Logistic Regression"]["chosen_C"]
    lr = LogisticRegression(
        C=C, class_weight="balanced", max_iter=2000, random_state=SEED
    )
    lr.fit(X_train, train.sentiment)
    classes = list(lr.classes_)

    try:
        names = np.asarray(vec.get_feature_names_out())
    except AttributeError:  # scikit-learn < 1.0
        names = np.asarray(vec.get_feature_names())

    ref = trad["models"]["Logistic Regression"]
    full_pred = lr.predict(X_test)
    print(
        f"reference (stored bigram model):    acc={ref['accuracy']:.4f} "
        f"macroF1={ref['macro_f1']:.4f}"
    )
    print(
        f"full unigram {MAX_FEATURES // 1000}k features:      "
        f"acc={accuracy_score(test.sentiment, full_pred):.4f} "
        f"macroF1={f1_score(test.sentiment, full_pred, average='macro'):.4f}"
    )

    # Prune to the top features by max |coefficient| across the 3 classes.
    magnitude = np.abs(lr.coef_).max(axis=0)
    top = np.sort(np.argsort(magnitude)[::-1][:TOP_FEATURES])
    coef_keep = lr.coef_[:, top]

    def score_with(coef: np.ndarray) -> np.ndarray:
        sub = X_test[:, top].toarray()
        decision = sub @ coef.T + lr.intercept_
        return np.asarray(classes)[decision.argmax(axis=1)]

    pruned_pred = score_with(coef_keep)
    print(
        f"pruned top-{TOP_FEATURES}:               "
        f"acc={accuracy_score(test.sentiment, pruned_pred):.4f} "
        f"macroF1={f1_score(test.sentiment, pruned_pred, average='macro'):.4f}"
    )

    # int8 quantization with a single global scale.
    scale = float(np.abs(coef_keep).max()) / 127.0
    quantized = np.clip(np.round(coef_keep / scale), -128, 127).astype(np.int8)
    q_pred = score_with(quantized.astype(np.float64) * scale)
    q_acc = accuracy_score(test.sentiment, q_pred)
    q_f1 = f1_score(test.sentiment, q_pred, average="macro")
    print(
        f"quantized int8 (what ships):        acc={q_acc:.4f} macroF1={q_f1:.4f}"
    )

    payload = {
        "type": "tfidf_logreg",
        "labels": classes,
        "config": {"lowercase": True, "sublinear_tf": True, "ngram_range": [1, 1]},
        "vocab": names[top].tolist(),
        "idf": [round(float(x), 4) for x in vec.idf_[top]],
        "scale": round(scale, 6),
        "coef": quantized.tolist(),
        "intercept": [round(float(x), 4) for x in lr.intercept_],
        "test_accuracy": r2(q_acc),
        "test_macro_f1": r2(q_f1),
        "aspect_keywords": {a: list(k) for a, k in ASPECT_KEYWORDS.items()},
        "provenance": trad["provenance"],
    }
    dump(OUT / "analyzer.json", payload)


# --- main ------------------------------------------------------------------------

def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    raw = pd.read_csv(RAW)
    absa_df = pd.read_csv(ABSA)
    real_ann = pd.read_csv(RESEARCH_DATA / "real" / "real_aspect_annotations.csv")

    products = build_products(raw)
    dump(OUT / "products.json", {"products": products})

    build_verdicts(absa_df, build_real_check(real_ann), products)
    build_reviews_sample()
    trad = build_model_results()
    build_analyzer(trad)

    for name in LEGACY_FILES:
        legacy = OUT / name
        if legacy.exists():
            legacy.unlink()
            print(f"removed legacy {legacy.relative_to(ROOT)}")

    print(f"\n{'file':42s} {'size KB':>8s}")
    total = 0
    for path in sorted(OUT.rglob("*.json")):
        size = path.stat().st_size
        total += size
        print(f"{str(path.relative_to(OUT)):42s} {size / 1024:8.1f}")
    print(f"{'TOTAL':42s} {total / 1024:8.1f}   (budget {BUDGET_KB} KB)")
    if total / 1024 > BUDGET_KB:
        print("!! TOTAL OVER BUDGET — do not deploy until this is reduced.")
        sys.exit(1)


if __name__ == "__main__":
    main()
import { useEffect, useState } from "react";
import { loadData } from "../lib/data.js";

const PIPELINE_STEPS = [
  {
    title: "Collect reviews",
    body: "Buyer reviews from Indian refurbished-product platforms. The verdict corpus on this site is a synthetic demonstration set; 2,000 real Amazon reviews are analysed separately and always badged as real.",
  },
  {
    title: "Detect aspects",
    body: "Each review is split into clauses and matched against a controlled vocabulary of 13 aspects — battery, display, delivery, trust and more.",
  },
  {
    title: "Score sentiment",
    body: "A TF-IDF + Logistic Regression model labels each mention Positive, Neutral or Negative. The same model ships as a 12 KB JSON file and runs entirely in your browser on the Analyze page.",
  },
  {
    title: "Score platforms",
    body: "Per-platform sub-scores (0–10) are computed from the sentiment distribution of each aspect group, then combined into a weighted overall score.",
  },
  {
    title: "Publish verdicts",
    body: "A platform is recommended only with enough reviews and sufficient confidence. Otherwise the site says so instead of naming a winner.",
  },
];

const WEIGHTS = [
  ["Overall sentiment", "25%"],
  ["Product quality (condition, battery, performance, display, camera)", "25%"],
  ["Service (seller, delivery, packaging)", "15%"],
  ["Value for money", "15%"],
  ["Trust & refurbishment quality", "10%"],
  ["Return / refund experience", "10%"],
];

function ModelTable({ models }) {
  return (
    <div className="panel overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-white/5 text-left">
            <th className="px-4 py-3 text-muted font-medium">Model</th>
            <th className="px-4 py-3 text-muted font-medium text-right">
              Accuracy
            </th>
            <th className="px-4 py-3 text-muted font-medium text-right">
              Macro F1
            </th>
          </tr>
        </thead>
        <tbody>
          {models.map((m) => {
            const isBest = m.accuracy === Math.max(...models.map((x) => x.accuracy));
            return (
              <tr key={m.model} className="border-b border-white/5 last:border-0">
                <td className="px-4 py-2.5 text-body">
                  {m.model}
                  {isBest && (
                    <span className="ml-2 text-xs text-pos">best</span>
                  )}
                </td>
                <td className="px-4 py-2.5 text-right font-mono text-body">
                  {(m.accuracy * 100).toFixed(1)}%
                </td>
                <td className="px-4 py-2.5 text-right font-mono text-body">
                  {(m.macro_f1 * 100).toFixed(1)}%
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function HowItWorks() {
  const [results, setResults] = useState(null);

  useEffect(() => {
    loadData("model_results.json").then(setResults).catch(() => setResults({}));
  }, []);

  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <h1 className="font-heading text-3xl font-bold text-body mb-2">
        How it works
      </h1>
      <p className="text-muted mb-10">
        An inspection bench for refurbished electronics: every review is
        checked aspect by aspect, like a device test checklist.
      </p>

      {/* Pipeline */}
      <section className="mb-12">
        <h2 className="font-heading text-xl font-semibold text-body mb-4">
          The pipeline
        </h2>
        <ol className="space-y-3">
          {PIPELINE_STEPS.map((step, i) => (
            <li key={step.title} className="panel p-4 flex gap-4">
              <span className="font-heading font-bold text-accent text-lg shrink-0">
                {i + 1}
              </span>
              <div>
                <h3 className="font-heading font-semibold text-body">
                  {step.title}
                </h3>
                <p className="text-sm text-muted mt-0.5">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* Model comparison */}
      <section className="mb-12">
        <h2 className="font-heading text-xl font-semibold text-body mb-2">
          Model comparison
        </h2>
        <p className="text-muted text-sm mb-4">
          Stated plainly: on this dataset, the simple TF-IDF + Logistic
          Regression model matched or beat the BERT-based models. The live
          analyzer on the Analyze page is that simple model — it is accurate
          enough here and runs instantly in your browser with no downloads.
        </p>
        {results && results.models ? (
          <ModelTable models={results.models} />
        ) : (
          <p className="text-muted text-sm">Model comparison data unavailable.</p>
        )}
        {results && results.training && (
          <p className="mt-3 text-xs text-muted">
            Evaluation: review-level stratified 70/15/15 split, seed{" "}
            {results.training.seed}; unit of analysis: aspect annotation.{" "}
            {results.training.provenance}
          </p>
        )}
      </section>

      {/* Scoring methodology */}
      <section className="mb-12">
        <h2 className="font-heading text-xl font-semibold text-body mb-2">
          How platform scores are computed
        </h2>
        <p className="text-muted text-sm mb-4">
          Each sub-score is (positive% × 1.0 + neutral% × 0.5 + negative% × 0.0) × 10.
          The overall score is a weighted sum:
        </p>
        <div className="panel overflow-hidden">
          {WEIGHTS.map(([label, weight], i) => (
            <div
              key={label}
              className={`flex items-center justify-between px-4 py-2.5 text-sm ${
                i > 0 ? "border-t border-white/5" : ""
              }`}
            >
              <span className="text-body">{label}</span>
              <span className="font-mono text-muted">{weight}</span>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted">
          Platforms below the minimum review threshold are excluded from
          ranking — the site never claims a winner on a tiny sample.
        </p>
      </section>

      {/* Limitations */}
      <section>
        <h2 className="font-heading text-xl font-semibold text-body mb-4">
          Limitations — read before you buy
        </h2>
        <ul className="space-y-2 text-sm text-muted list-disc list-inside marker:text-accent">
          <li>
            Verdicts come from a synthetic demonstration corpus, not live
            marketplace data. They show the method, not current market truth.
          </li>
          <li>
            Real-review checks are from 2,000 Amazon reviews and are never
            mixed into the platform rankings.
          </li>
          <li>
            Aspect detection is keyword-based; subtle or sarcastic phrasing
            can be missed or mislabelled.
          </li>
          <li>
            Sentiment reflects historical reviews — not current prices, stock,
            warranty terms, or seller behaviour.
          </li>
          <li>
            When confidence is low, no winner is named. That is a feature, not
            missing data.
          </li>
        </ul>
      </section>
    </div>
  );
}
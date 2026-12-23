import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { loadData } from "../lib/data.js";

const ASPECT_ORDER = [
  "Condition", "Battery", "Performance", "Display", "Camera",
  "Accessories", "Packaging", "Delivery", "Seller Service",
  "Return/Refund", "Price/Value", "Repair/Refurbishment", "Trust/Authenticity",
];

function scoreColor(score) {
  if (score == null) return "text-muted";
  if (score >= 7) return "text-pos";
  if (score >= 4.5) return "text-warn";
  return "text-neg";
}

function scoreBar(score) {
  if (score == null) return { width: "0%", bg: "bg-muted/30" };
  const pct = Math.min(score * 10, 100);
  const bg = score >= 7 ? "bg-pos" : score >= 4.5 ? "bg-warn" : "bg-neg";
  return { width: `${pct}%`, bg };
}

function ConfidenceBadge({ level }) {
  const styles = {
    HIGH: "bg-pos/10 text-pos border-pos/20",
    MEDIUM: "bg-warn/10 text-warn border-warn/20",
    LOW: "bg-neg/10 text-neg border-neg/20",
  };
  return (
    <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${styles[level] || styles.LOW}`}>
      {level} confidence
    </span>
  );
}

function PlatformCard({ platform, rank }) {
  const bar = scoreBar(platform.overall);
  return (
    <div className="panel p-5">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-muted text-sm font-mono">#{rank}</span>
            <h3 className="font-heading font-semibold text-body">
              {platform.platform}
            </h3>
          </div>
          <p className="text-sm text-muted mt-0.5">
            {platform.reviews} reviews analyzed
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className="badge-demo">Demo data</span>
          <ConfidenceBadge level={platform.confidence} />
        </div>
      </div>

      {/* Overall score bar */}
      <div className="mb-4">
        <div className="flex justify-between text-sm mb-1">
          <span className="text-muted">Overall score</span>
          <span className={`font-semibold ${scoreColor(platform.overall)}`}>
            {platform.overall != null ? platform.overall.toFixed(1) : "—"} / 10
          </span>
        </div>
        <div className="h-2 rounded-full bg-white/5 overflow-hidden">
          <div
            className={`h-full rounded-full ${bar.bg}`}
            style={{ width: bar.width }}
          />
        </div>
      </div>

      {/* Aspect checklist — inspection-report style */}
      <details className="group">
        <summary className="cursor-pointer text-sm text-accent hover:text-body transition-colors select-none">
          Inspection report — 13 aspects
        </summary>
        <ul className="mt-3 space-y-2">
          {ASPECT_ORDER.map((aspect) => {
            const score = platform.aspects[aspect];
            const aBar = scoreBar(score);
            return (
              <li key={aspect} className="flex items-center gap-3">
                <span className="w-40 shrink-0 text-sm text-muted truncate">
                  {aspect}
                </span>
                <div className="flex-1 h-1.5 rounded-full bg-white/5 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${aBar.bg}`}
                    style={{ width: aBar.width }}
                  />
                </div>
                <span className={`w-10 text-right text-sm font-mono ${scoreColor(score)}`}>
                  {score != null ? score.toFixed(1) : "—"}
                </span>
              </li>
            );
          })}
        </ul>
      </details>
    </div>
  );
}

function RealCheck({ realCheck }) {
  if (!realCheck) return null;
  const aspects = Object.entries(realCheck.aspects)
    .filter(([, v]) => v.mentions >= 5)
    .sort((a, b) => b[1].mentions - a[1].mentions);

  return (
    <section className="mt-10">
      <div className="flex items-center gap-2 mb-3">
        <h2 className="font-heading text-lg font-semibold text-body">
          Real-review aspect check
        </h2>
        <span className="badge-real">Real reviews</span>
      </div>
      <p className="text-sm text-muted mb-4">
        Aspect-level sentiment from {realCheck.reviews_with_annotations.toLocaleString()} real
        Amazon reviews ({realCheck.data_origin}). This is separate from the
        platform ranking above and does not influence it.
      </p>
      <div className="panel p-5 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-muted border-b border-white/5">
              <th className="pb-2 pr-4 font-medium">Aspect</th>
              <th className="pb-2 pr-4 font-medium text-right">Mentions</th>
              <th className="pb-2 pr-4 font-medium text-right">Pos</th>
              <th className="pb-2 pr-4 font-medium text-right">Neg</th>
              <th className="pb-2 font-medium text-right">Net</th>
            </tr>
          </thead>
          <tbody>
            {aspects.map(([aspect, v]) => (
              <tr key={aspect} className="border-b border-white/5 last:border-0">
                <td className="py-1.5 pr-4 text-body">{aspect}</td>
                <td className="py-1.5 pr-4 text-right text-muted">{v.mentions}</td>
                <td className="py-1.5 pr-4 text-right text-pos">{v.positive}</td>
                <td className="py-1.5 pr-4 text-right text-neg">{v.negative}</td>
                <td className={`py-1.5 text-right font-mono ${v.net >= 0 ? "text-pos" : "text-neg"}`}>
                  {v.net > 0 ? "+" : ""}{v.net.toFixed(1)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function Verdict() {
  const { productId } = useParams();
  const [data, setData] = useState(null);
  const [products, setProducts] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([loadData("products.json"), loadData(`verdicts/${productId}.json`)])
      .then(([prods, verdict]) => {
        if (!cancelled) {
          setProducts(prods.products);
          setData(verdict);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });
    return () => { cancelled = true; };
  }, [productId]);

  if (error) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20">
        <h1 className="font-heading text-2xl font-bold mb-3 text-center">
          We don't have data for this product yet
        </h1>
        <p className="text-muted text-center mb-8">
          We haven't analyzed reviews for this product, so there's no verdict
          to show.
        </p>

        {/* Similar products */}
        {products && products.length > 0 && (
          <section className="mb-8">
            <h2 className="font-heading text-lg font-semibold text-body mb-3">
              Similar products we do have
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {products.slice(0, 4).map((p) => (
                <Link
                  key={p.id}
                  to={`/verdict/${p.id}`}
                  className="panel p-4 hover:border-accent/30 transition-colors"
                >
                  <span className="text-body font-medium">{p.name}</span>
                  <span className="text-muted text-sm ml-2">
                    {p.brand} · {p.category}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-center gap-4">
          <Link
            to="/analyze"
            className="bg-accent/10 text-accent border border-accent/20 rounded-lg px-5 py-2.5 text-sm font-medium hover:bg-accent/20 transition-colors"
          >
            Analyze a pasted review instead
          </Link>
          <a
            href={`mailto:refurbiq@example.com?subject=Product%20request:%20${encodeURIComponent(productId)}`}
            className="bg-panel text-body border border-white/10 rounded-lg px-5 py-2.5 text-sm font-medium hover:border-accent/30 transition-colors"
          >
            Request this product
          </a>
          <Link to="/" className="text-accent hover:underline text-sm">
            ← Back to search
          </Link>
        </div>
      </div>
    );
  }

  if (!data || !products) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <p className="text-muted">Loading verdict…</p>
      </div>
    );
  }

  const { product, winner, confidence, reasons, warnings, runner_up, reviews_analyzed, platforms, real_check } = data;
  const lowConfidence = !winner || confidence === "LOW";

  return (
    <div className="max-w-4xl mx-auto px-4 py-10 animate-fade-up">
      {/* Product selector */}
      <div className="mb-8">
        <label htmlFor="product-select" className="block text-sm text-muted mb-1">
          Product
        </label>
        <select
          id="product-select"
          value={productId}
          onChange={(e) => {
            window.location.hash = "";
            window.location.pathname = `/verdict/${e.target.value}`;
          }}
          className="bg-panel border border-white/10 rounded-lg px-3 py-2 text-body text-sm focus:outline-none focus:ring-2 focus:ring-accent"
        >
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.brand} — {p.category})
            </option>
          ))}
        </select>
      </div>

      {/* Verdict header */}
      <header className="mb-8">
        <p className="text-sm text-muted mb-1">
          {product.brand} · {product.category} · {reviews_analyzed} reviews analyzed
        </p>
        <h1 className="font-heading text-3xl font-bold text-body mb-2">
          {product.name}
        </h1>

        {lowConfidence ? (
          <div className="panel p-4 border-warn/20">
            <p className="text-warn font-medium">
              Not enough consistent evidence to name a winner.
            </p>
            <p className="text-sm text-muted mt-1">
              Confidence is too low to recommend a specific platform for this product.
            </p>
          </div>
        ) : (
          <div className="panel p-5">
            <div className="flex flex-wrap items-center gap-3 mb-2">
              <span className="text-sm text-muted">Recommended platform:</span>
              <span className="font-heading text-xl font-bold text-accent">
                {winner}
              </span>
              <ConfidenceBadge level={confidence} />
              <span className="badge-demo">Demo data</span>
            </div>
            {runner_up && (
              <p className="text-sm text-muted">
                Runner-up: {runner_up}
              </p>
            )}
          </div>
        )}
      </header>

      {/* Reasons & warnings */}
      {(reasons.length > 0 || warnings.length > 0) && (
        <div className="grid sm:grid-cols-2 gap-4 mb-8">
          {reasons.length > 0 && (
            <div className="panel p-4">
              <h3 className="text-sm font-medium text-pos mb-2">Why</h3>
              <ul className="space-y-1">
                {reasons.map((r, i) => (
                  <li key={i} className="text-sm text-body">• {r}</li>
                ))}
              </ul>
            </div>
          )}
          {warnings.length > 0 && (
            <div className="panel p-4">
              <h3 className="text-sm font-medium text-warn mb-2">Watch out</h3>
              <ul className="space-y-1">
                {warnings.map((w, i) => (
                  <li key={i} className="text-sm text-body">• {w}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Ranked platforms */}
      <section>
        <h2 className="font-heading text-lg font-semibold text-body mb-4">
          Platform ranking
        </h2>
        <div className="space-y-4">
          {platforms.map((p, i) => (
            <PlatformCard key={p.platform} platform={p} rank={i + 1} />
          ))}
        </div>
      </section>

      {/* Real-review check (separate, never mixed) */}
      <RealCheck realCheck={real_check} />
    </div>
  );
}
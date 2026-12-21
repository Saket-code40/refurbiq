import { useEffect, useState } from "react";
import { loadData } from "../lib/data.js";

const ASPECT_ORDER = [
  "Condition", "Battery", "Performance", "Display", "Camera",
  "Accessories", "Packaging", "Delivery", "Seller Service",
  "Return/Refund", "Price/Value", "Repair/Refurbishment", "Trust/Authenticity",
];

function scoreColor(score) {
  if (score == null) return "bg-muted/20";
  if (score >= 7) return "bg-pos";
  if (score >= 4.5) return "bg-warn";
  return "bg-neg";
}

function AspectBar({ score, label }) {
  const pct = score == null ? 0 : Math.min(score * 10, 100);
  return (
    <div
      className="flex items-center gap-2"
      title={`${label}: ${score != null ? `${score}/10` : "no data"}`}
    >
      <div className="flex-1 h-3 bg-white/5 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full ${scoreColor(score)}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-xs text-muted w-8 text-right font-mono">
        {score != null ? score.toFixed(1) : "—"}
      </span>
    </div>
  );
}

function PlatformToggle({ platform, selected, onToggle }) {
  return (
    <button
      onClick={onToggle}
      aria-pressed={selected}
      className={`panel p-3 text-left text-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
        selected ? "border-accent/40 bg-accent/5" : "hover:border-white/15"
      }`}
    >
      <span className="font-heading font-semibold text-body">
        {platform}
      </span>
      {selected && <span className="text-accent ml-1.5">✓</span>}
    </button>
  );
}

export default function Compare() {
  const [products, setProducts] = useState(null);
  const [selectedProduct, setSelectedProduct] = useState("");
  const [verdict, setVerdict] = useState(null);
  const [selectedPlatforms, setSelectedPlatforms] = useState([]);

  useEffect(() => {
    loadData("products.json").then((data) => {
      setProducts(data.products);
      if (data.products.length > 0) setSelectedProduct(data.products[0].id);
    });
  }, []);

  useEffect(() => {
    if (!selectedProduct) return;
    setVerdict(null);
    loadData(`verdicts/${selectedProduct}.json`).then((v) => {
      setVerdict(v);
      // Default to the top-3 ranked platforms.
      setSelectedPlatforms(v.platforms.slice(0, 3).map((p) => p.platform));
    });
  }, [selectedProduct]);

  function togglePlatform(name) {
    setSelectedPlatforms((prev) => {
      if (prev.includes(name)) return prev.filter((p) => p !== name);
      if (prev.length >= 3) return prev; // hard cap of 3
      return [...prev, name];
    });
  }

  const visible = verdict
    ? verdict.platforms.filter((p) => selectedPlatforms.includes(p.platform))
    : [];

  return (
    <div className="max-w-5xl mx-auto px-4 py-12">
      <h1 className="font-heading text-3xl font-bold text-body mb-2">
        Compare platforms
      </h1>
      <p className="text-muted mb-6">
        Pick a product, then select up to 3 platforms to compare across the
        13 inspection aspects.
      </p>

      {products && (
        <div className="mb-6">
          <label
            htmlFor="product-select"
            className="text-sm text-muted block mb-1"
          >
            Product
          </label>
          <select
            id="product-select"
            value={selectedProduct}
            onChange={(e) => setSelectedProduct(e.target.value)}
            className="bg-panel border border-white/10 rounded-lg px-4 py-2.5 text-body focus:outline-none focus:ring-2 focus:ring-accent"
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.brand} · {p.category})
              </option>
            ))}
          </select>
        </div>
      )}

      {verdict && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mb-8">
          {verdict.platforms.map((p) => (
            <PlatformToggle
              key={p.platform}
              platform={p.platform}
              selected={selectedPlatforms.includes(p.platform)}
              onToggle={() => togglePlatform(p.platform)}
            />
          ))}
        </div>
      )}

      {visible.length > 0 && (
        <div className="panel overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/5">
                <th className="text-left px-4 py-3 text-muted font-medium">
                  Aspect
                </th>
                {visible.map((p) => (
                  <th key={p.platform} className="px-4 py-3 text-left">
                    <span className="font-heading font-semibold text-body">
                      {p.platform}
                    </span>
                    <span className="block text-xs text-muted font-normal">
                      {p.reviews} reviews
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ASPECT_ORDER.map((aspect) => (
                <tr
                  key={aspect}
                  className="border-b border-white/5 last:border-0"
                >
                  <td className="px-4 py-2.5 text-muted whitespace-nowrap">
                    {aspect}
                  </td>
                  {visible.map((p) => (
                    <td key={p.platform} className="px-4 py-2.5 min-w-[130px]">
                      <AspectBar
                        score={p.aspects[aspect]}
                        label={`${p.platform} — ${aspect}`}
                      />
                    </td>
                  ))}
                </tr>
              ))}
              <tr className="border-t border-accent/20">
                <td className="px-4 py-3 font-heading font-semibold text-body">
                  Overall
                </td>
                {visible.map((p) => (
                  <td key={p.platform} className="px-4 py-3">
                    <span className="font-heading font-bold text-accent text-lg">
                      {p.overall}/10
                    </span>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {verdict && visible.length === 0 && (
        <p className="text-muted text-sm">
          Select at least one platform above to see the comparison.
        </p>
      )}

      {verdict && (
        <p className="mt-4 text-xs text-muted flex items-center gap-2">
          <span className="badge-demo">Demo data</span>
          Scores come from the synthetic demonstration corpus.
        </p>
      )}
    </div>
  );
}
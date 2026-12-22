import { useEffect, useState, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { loadData } from "../lib/data.js";
import { fuzzySearch } from "../lib/fuzzy.js";

const CATEGORIES = ["All", "Phone", "Laptop", "Camera"];

function SourceBadge({ source }) {
  return source === "real" ? (
    <span className="badge-real">Real reviews</span>
  ) : (
    <span className="badge-demo">Demo data</span>
  );
}

export default function Search() {
  const [products, setProducts] = useState(null);
  const [searchParams] = useSearchParams();
  const initialQ = searchParams.get("q") || "";
  const [query, setQuery] = useState(initialQ);
  const [category, setCategory] = useState("All");
  const [platformFilter, setPlatformFilter] = useState("All");

  useEffect(() => {
    loadData("products.json")
      .then((d) => setProducts(d.products))
      .catch(() => setProducts([]));
  }, []);

  // Unique platforms across all products.
  const allPlatforms = useMemo(() => {
    if (!products) return [];
    const set = new Set();
    for (const p of products) {
      for (const pl of p.platforms) set.add(pl);
    }
    return [...set].sort();
  }, [products]);

  const filtered = useMemo(() => {
    if (!products) return [];
    let list = products;

    if (query.trim()) {
      list = fuzzySearch(products, query, 50);
    }

    if (category !== "All") {
      list = list.filter((p) => p.category === category);
    }

    if (platformFilter !== "All") {
      list = list.filter((p) => p.platforms.includes(platformFilter));
    }

    return list;
  }, [products, query, category, platformFilter]);

  if (!products) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <p className="text-muted">Loading…</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      <h1 className="font-heading text-3xl font-bold text-body mb-6">
        Browse products
      </h1>

      {/* Search input */}
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Filter by name, brand or keyword…"
        aria-label="Filter products"
        className="w-full bg-panel border border-white/10 rounded-xl px-5 py-3 text-body placeholder:text-muted/60 focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent mb-6"
      />

      {/* Category chips */}
      <div className="flex flex-wrap gap-2 mb-4">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCategory(c)}
            aria-pressed={category === c}
            className={`px-4 py-1.5 rounded-full text-sm font-medium border transition-colors ${
              category === c
                ? "bg-accent/15 text-accent border-accent/30"
                : "bg-panel text-muted border-white/10 hover:border-accent/30 hover:text-body"
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {/* Platform filter */}
      <div className="mb-8">
        <label htmlFor="platform-filter" className="text-sm text-muted mr-2">
          Platform:
        </label>
        <select
          id="platform-filter"
          value={platformFilter}
          onChange={(e) => setPlatformFilter(e.target.value)}
          className="bg-panel border border-white/10 rounded-lg px-3 py-1.5 text-body text-sm focus:outline-none focus:ring-2 focus:ring-accent"
        >
          <option value="All">All platforms</option>
          {allPlatforms.map((pl) => (
            <option key={pl} value={pl}>
              {pl}
            </option>
          ))}
        </select>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="panel p-6 text-center">
          <p className="text-muted mb-2">No products found.</p>
          <Link to="/" className="text-accent hover:underline text-sm">
            ← Back to home search
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {filtered.map((p) => (
            <Link
              key={p.id}
              to={`/verdict/${p.id}`}
              className="panel p-5 hover:border-accent/30 transition-colors group"
            >
              <div className="flex items-start justify-between mb-2">
                <div>
                  <h3 className="font-heading font-semibold text-body group-hover:text-accent transition-colors">
                    {p.name}
                  </h3>
                  <p className="text-sm text-muted">
                    {p.brand} · {p.category}
                  </p>
                </div>
                <SourceBadge source={p.source} />
              </div>
              <p className="text-sm text-muted">
                {p.reviews} reviews · {p.platforms.length} platforms
              </p>
              <p className="mt-2 text-xs text-accent group-hover:underline">
                View verdict →
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
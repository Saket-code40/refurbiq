import { useEffect, useState, useRef, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { loadData } from "../lib/data.js";
import { fuzzySearch } from "../lib/fuzzy.js";

function SearchBox({ products }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const inputRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (query.trim()) {
      const matches = fuzzySearch(products, query);
      setResults(matches);
      setOpen(true);
      setActive(matches.length > 0 ? 0 : -1);
    } else {
      setResults([]);
      setOpen(false);
      setActive(-1);
    }
  }, [query, products]);

  const go = useCallback(
    (id) => {
      setOpen(false);
      navigate(`/verdict/${id}`);
    },
    [navigate]
  );

  const onKeyDown = (e) => {
    if (!open || results.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (i + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i - 1 + results.length) % results.length);
    } else if (e.key === "Enter" && active >= 0) {
      e.preventDefault();
      go(results[active].id);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <div className="relative">
      <input
        ref={inputRef}
        type="search"
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
        aria-controls="search-listbox"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onFocus={() => query && setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={onKeyDown}
        placeholder="Search a phone, laptop or camera…"
        aria-label="Search products"
        className="w-full bg-panel border border-white/10 rounded-xl px-5 py-4 text-lg text-body placeholder:text-muted/60 focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent"
      />
      {open && results.length > 0 && (
        <ul
          id="search-listbox"
          role="listbox"
          className="absolute z-20 mt-2 w-full bg-panel border border-white/10 rounded-xl shadow-lg overflow-hidden"
        >
          {results.map((p, i) => (
            <li key={p.id} role="option" aria-selected={i === active}>
              <button
                type="button"
                onClick={() => go(p.id)}
                onMouseEnter={() => setActive(i)}
                className={`w-full text-left px-5 py-3 transition-colors ${
                  i === active ? "bg-accent/15" : "hover:bg-accent/10"
                }`}
              >
                <span className="text-body font-medium">{p.name}</span>
                <span className="text-muted text-sm ml-2">
                  {p.brand} · {p.category} · {p.reviews} reviews
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {open && query.trim() && results.length === 0 && (
        <div className="absolute z-20 mt-2 w-full bg-panel border border-white/10 rounded-xl shadow-lg px-5 py-4">
          <p className="text-muted text-sm">
            No products match "{query}".{" "}
            <Link to={`/search?q=${encodeURIComponent(query)}`} className="text-accent hover:underline">
              See all results →
            </Link>
          </p>
        </div>
      )}
      <div className="mt-3 flex items-center gap-3">
        <Link
          to="/search"
          className="text-sm text-accent hover:underline"
        >
          Browse all products →
        </Link>
      </div>
    </div>
  );
}

function ExampleVerdict() {
  const [verdict, setVerdict] = useState(null);

  useEffect(() => {
    loadData("verdicts/iphone-13.json")
      .then(setVerdict)
      .catch(() => setVerdict({ error: true }));
  }, []);

  if (!verdict || verdict.error) return null;

  const winnerPlatform = verdict.platforms.find(
    (p) => p.platform === verdict.winner
  );

  return (
    <Link
      to="/verdict/iphone-13"
      className="block panel p-6 hover:border-accent/30 transition-colors group"
    >
      <div className="flex items-start justify-between mb-3">
        <div>
          <p className="text-xs text-muted uppercase tracking-wide mb-1">
            Example verdict
          </p>
          <h3 className="font-heading text-lg font-semibold text-body group-hover:text-accent transition-colors">
            {verdict.product.name}
          </h3>
        </div>
        <span className="badge-demo">Demo data</span>
      </div>
      <div className="flex items-baseline gap-3 flex-wrap">
        <span className="text-2xl font-heading font-bold text-accent">
          {verdict.winner || "No clear winner"}
        </span>
        {winnerPlatform && (
          <span className="text-muted text-sm">
            {winnerPlatform.overall}/10 ·{" "}
            {verdict.confidence.toLowerCase()} confidence
          </span>
        )}
      </div>
      {verdict.reasons.length > 0 && (
        <p className="mt-2 text-sm text-muted">{verdict.reasons[0]}</p>
      )}
      {!verdict.winner && (
        <p className="mt-2 text-sm text-warn">
          Confidence is too low to name a winner for this product.
        </p>
      )}
      <p className="mt-3 text-xs text-accent group-hover:underline">
        See full inspection report →
      </p>
    </Link>
  );
}

export default function Home() {
  const [products, setProducts] = useState(null);

  useEffect(() => {
    loadData("products.json")
      .then((d) => setProducts(d.products))
      .catch(() => setProducts([]));
  }, []);

  return (
    <div className="max-w-4xl mx-auto px-4 py-16">
      <section className="mb-16">
        <h1 className="font-heading text-4xl sm:text-5xl font-bold text-body mb-4 leading-tight">
          Where should you buy
          <br />
          <span className="text-accent">refurbished?</span>
        </h1>
        <p className="text-muted text-lg mb-8 max-w-2xl">
          RefurbIQ analyzes buyer reviews across Indian refurbished-product
          platforms, scores 13 inspection aspects per platform, and tells you
          where to buy — with the evidence to back it up.
        </p>
        {products && products.length > 0 && <SearchBox products={products} />}
      </section>

      <section>
        <h2 className="font-heading text-xl font-semibold text-body mb-4">
          See it in action
        </h2>
        <ExampleVerdict />
      </section>

      <section className="mt-16 grid sm:grid-cols-3 gap-4">
        {[
          {
            title: "13 aspects scored",
            desc: "Battery, display, delivery, trust and more — like a device test checklist.",
          },
          {
            title: "Real vs demo data",
            desc: "Every platform is badged. Verdicts use the synthetic corpus; real Amazon reviews are shown separately.",
          },
          {
            title: "In-browser analyzer",
            desc: "Paste any review and get aspect-level sentiment instantly, with an honest note about where the text goes.",
          },
        ].map((card) => (
          <div key={card.title} className="panel p-5">
            <h3 className="font-heading font-semibold text-body mb-1">
              {card.title}
            </h3>
            <p className="text-sm text-muted">{card.desc}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
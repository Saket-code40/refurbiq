import { useState } from "react";
import { analyzeLocal } from "../lib/analyzer.js";

const SENTIMENT_TEXT = {
  Positive: "text-pos",
  Neutral: "text-warn",
  Negative: "text-neg",
};

function ConfidenceBar({ value }) {
  const pct = Math.round(value * 100);
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-2 bg-white/5 rounded-full overflow-hidden">
        <div
          className="h-full bg-accent rounded-full"
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-xs text-muted w-10 text-right">{pct}%</span>
    </div>
  );
}

function ResultCard({ result }) {
  return (
    <div className="panel p-4 animate-fade-up">
      <div className="flex items-center justify-between mb-2">
        <span className="font-heading font-semibold text-body">
          {result.aspect}
        </span>
        <span className={`text-sm font-medium ${SENTIMENT_TEXT[result.sentiment]}`}>
          {result.sentiment}
        </span>
      </div>
      <ConfidenceBar value={result.confidence} />
      {result.clause && (
        <p className="mt-2 text-xs text-muted italic truncate">
          “{result.clause}”
        </p>
      )}
    </div>
  );
}

export default function Analyze() {
  const [text, setText] = useState("");
  const [results, setResults] = useState(null);
  const [engine, setEngine] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  async function handleAnalyze() {
    if (!text.trim()) return;
    setLoading(true);
    setError(null);
    setResults(null);
    setEngine(null);

    // Try Gemini via the serverless proxy; any failure falls back to local.
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: text.trim() }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.aspects) {
          setResults(data.aspects);
          setEngine("gemini");
          setLoading(false);
          return;
        }
      }
    } catch {
      // API unavailable (local dev without Vercel, network, etc.) — fall through.
    }

    try {
      const localResults = await analyzeLocal(text.trim());
      setResults(localResults);
      setEngine("local");
    } catch (err) {
      setError(`Analysis failed: ${err.message}`);
    }
    setLoading(false);
  }

  const privacyNote =
    engine === "gemini"
      ? "Analyzed by Google Gemini — the text was sent to Google's API."
      : engine === "local"
      ? "Runs in your browser. Nothing is sent anywhere."
      : "Uses Gemini when available; otherwise a local model runs entirely in your browser.";

  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <h1 className="font-heading text-3xl font-bold mb-2">Analyze a review</h1>
      <p className="text-muted mb-1">
        Paste a refurbished-product review to get aspect-level sentiment.
      </p>
      <p className="text-xs text-muted mb-6">{privacyNote}</p>

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder='e.g. "The battery drains fast but the screen looks brand new. Delivery was late."'
        rows={5}
        aria-label="Review text"
        className="w-full bg-panel border border-white/10 rounded-lg p-4 text-body placeholder:text-muted/50 resize-y focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent"
      />

      <button
        onClick={handleAnalyze}
        disabled={loading || !text.trim()}
        className="mt-4 bg-accent text-base font-semibold px-6 py-2.5 rounded-lg hover:bg-accent/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-base"
      >
        {loading ? "Analyzing…" : "Analyze"}
      </button>

      {error && (
        <div className="mt-6 panel p-4 border-neg/30">
          <p className="text-neg text-sm">{error}</p>
        </div>
      )}

      {results && results.length > 0 && (
        <div className="mt-8">
          <div className="flex items-center gap-3 mb-4">
            <h2 className="font-heading text-lg font-semibold text-body">Results</h2>
            <span
              className={`text-xs px-2 py-0.5 rounded-full border ${
                engine === "gemini"
                  ? "border-accent/20 text-accent bg-accent/10"
                  : "border-pos/20 text-pos bg-pos/10"
              }`}
            >
              {engine === "gemini" ? "Gemini API" : "Local model"}
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {results.map((r, i) => (
              <ResultCard key={`${r.aspect}-${i}`} result={r} />
            ))}
          </div>
        </div>
      )}

      {results && results.length === 0 && (
        <div className="mt-6 panel p-4">
          <p className="text-muted text-sm">
            No specific aspects detected. Try a review that mentions battery,
            screen, delivery, price, etc.
          </p>
        </div>
      )}
    </div>
  );
}
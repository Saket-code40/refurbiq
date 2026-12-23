/**
 * Local TF-IDF + Logistic Regression analyzer.
 * Loads analyzer.json and scores text entirely in the browser.
 * Used as the fallback when the Gemini API is unavailable.
 */

import { assetUrl } from "./data.js";

let modelData = null;

export async function loadAnalyzer() {
  if (modelData) return modelData;
  const res = await fetch(assetUrl("data/analyzer.json"));
  if (!res.ok) throw new Error("Failed to load analyzer model");
  modelData = await res.json();
  return modelData;
}

// Tokenize text into lowercase unigrams (matches the Python vectorizer).
function tokenize(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 0);
}

// TF-IDF vector for the given tokens using the model's vocab and IDF.
function tfidfVector(tokens, model) {
  const { vocab, idf, config } = model;
  const vec = new Float32Array(vocab.length);
  const tf = new Map();
  for (const token of tokens) {
    tf.set(token, (tf.get(token) || 0) + 1);
  }
  for (const [word, count] of tf) {
    const idx = vocab.indexOf(word);
    if (idx !== -1) {
      // sublinear_tf: 1 + log(tf), same as sklearn with sublinear_tf=True
      const tfVal = config.sublinear_tf ? 1 + Math.log(count) : count;
      vec[idx] = tfVal * idf[idx];
    }
  }
  return vec;
}

/**
 * Score text with the quantized logistic regression model.
 * Returns { label, confidence } — label is "positive" | "neutral" | "negative".
 */
export function scoreText(text, model) {
  const tokens = tokenize(text);
  const vec = tfidfVector(tokens, model);
  const { coef, intercept, scale, labels } = model;

  // logits[c] = dot(coef[c], vec) * scale + intercept[c]; weights were
  // quantized to int8 on export, so multiply back by the scale factor.
  const logits = labels.map((_, c) => {
    let sum = intercept[c];
    for (let i = 0; i < vec.length; i++) {
      if (vec[i] !== 0) sum += coef[c][i] * scale * vec[i];
    }
    return sum;
  });

  // Softmax
  const maxLogit = Math.max(...logits);
  const exps = logits.map((l) => Math.exp(l - maxLogit));
  const sumExp = exps.reduce((a, b) => a + b, 0);
  const probs = exps.map((e) => e / sumExp);

  const bestIdx = probs.indexOf(Math.max(...probs));
  return { label: labels[bestIdx], confidence: probs[bestIdx] };
}

// Detect aspects mentioned in text via the exported keyword map.
export function detectAspects(text, aspectKeywords) {
  const lowered = text.toLowerCase();
  const found = [];
  for (const [aspect, keywords] of Object.entries(aspectKeywords)) {
    if (keywords.some((kw) => lowered.includes(kw))) found.push(aspect);
  }
  return found.length > 0 ? found : ["General"];
}

// Split review text into clauses on punctuation and contrast words.
export function splitClauses(text) {
  return text
    .split(/[,;.!?]+|\b(?:but|however|although|though|yet|while)\b/i)
    .map((c) => c.trim())
    .filter((c) => c.length > 3);
}

/**
 * Full local analysis: split into clauses, detect aspects per clause,
 * score each clause's sentiment. Returns one record per (aspect, sentiment)
 * pair so repeated mentions don't flood the results.
 */
export async function analyzeLocal(text) {
  const model = await loadAnalyzer();
  const clauses = splitClauses(text);
  const results = [];
  const seen = new Set();

  const toSentiment = (label) =>
    label === "positive" ? "Positive" : label === "negative" ? "Negative" : "Neutral";

  for (const clause of clauses) {
    const aspects = detectAspects(clause, model.aspect_keywords);
    const { label, confidence } = scoreText(clause, model);
    const sentiment = toSentiment(label);
    for (const aspect of aspects) {
      const key = `${aspect}|${sentiment}`;
      if (!seen.has(key)) {
        seen.add(key);
        results.push({ aspect, sentiment, confidence, clause });
      }
    }
  }

  // Fallback: no clause produced anything (very short text) — score the whole thing.
  if (results.length === 0) {
    const aspects = detectAspects(text, model.aspect_keywords);
    const { label, confidence } = scoreText(text, model);
    const sentiment = toSentiment(label);
    for (const aspect of aspects) {
      results.push({ aspect, sentiment, confidence, clause: text });
    }
  }

  return results;
}
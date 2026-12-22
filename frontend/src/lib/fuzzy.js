/**
 * Tiny typo-tolerant matcher — no external library.
 * Scores matches using character-bigram overlap (Dice coefficient),
 * which handles transpositions, missing chars, and short typos well.
 */

function bigrams(str) {
  const s = str.toLowerCase();
  const set = new Set();
  for (let i = 0; i < s.length - 1; i++) {
    set.add(s.slice(i, i + 2));
  }
  return set;
}

function dice(a, b) {
  if (a === b) return 1;
  const ba = bigrams(a);
  const bb = bigrams(b);
  if (ba.size === 0 && bb.size === 0) return 1;
  let overlap = 0;
  for (const g of ba) {
    if (bb.has(g)) overlap++;
  }
  return (2 * overlap) / (ba.size + bb.size);
}

/**
 * Search products by query. Returns sorted matches (best first).
 * Checks name, brand, category, and keywords with a fuzzy threshold.
 */
export function fuzzySearch(products, query, limit = 8) {
  const q = query.trim().toLowerCase();
  if (!q) return products.slice(0, limit);

  const scored = [];
  for (const p of products) {
    const targets = [p.name, p.brand, p.category, ...p.keywords];
    let best = 0;
    for (const t of targets) {
      const tl = t.toLowerCase();
      // Exact substring is always a strong match.
      if (tl.includes(q) || q.includes(tl)) {
        best = Math.max(best, 0.9);
        continue;
      }
      best = Math.max(best, dice(q, tl));
    }
    if (best >= 0.3) scored.push({ product: p, score: best });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.product);
}
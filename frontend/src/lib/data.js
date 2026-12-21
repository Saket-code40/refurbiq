/**
 * Lazy JSON loader with in-memory cache.
 * All data files live under public/data/ and are fetched per-page.
 */
const cache = new Map();

export async function loadData(path) {
  if (cache.has(path)) return cache.get(path);
  const base = import.meta.env.BASE_URL;
  const res = await fetch(`${base}data/${path}`);
  if (!res.ok) throw new Error(`Failed to load ${path}: ${res.status}`);
  const json = await res.json();
  cache.set(path, json);
  return json;
}
/**
 * Lazy JSON loader with in-memory cache.
 * All data files live under public/data/ and are fetched per-page.
 */
const cache = new Map();

/**
 * Resolve a site-root-relative path to a fetchable URL.
 *
 * Vite's BASE_URL is absolute ("/" by default), so this always resolves to
 * the site root regardless of the current route. A relative base would
 * resolve against the current path instead (e.g. /verdict/data/x.json) and
 * break on every non-root page.
 */
export function assetUrl(path) {
  const base = import.meta.env.BASE_URL || "/";
  return `${base.replace(/\/$/, "")}/${path}`;
}

export async function loadData(path) {
  if (cache.has(path)) return cache.get(path);
  const res = await fetch(assetUrl(`data/${path}`));
  if (!res.ok) throw new Error(`Failed to load ${path}: ${res.status}`);
  const json = await res.json();
  cache.set(path, json);
  return json;
}

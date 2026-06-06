import {
  normalizeDetail,
  unwrapMatchesResponse,
  normalizeMatchListItem,
} from './detailAdapter.js';

export const API_BASE_DEFAULT = import.meta.env.VITE_PAMPAS_API_BASE || 'http://127.0.0.1:9188';

/**
 * 开发环境下若 API base 为默认本机后端，则走 Vite 同源相对路径以启用 proxy，避免 CORS。
 */
export function resolveFetchUrl(apiBase, path) {
  const trimmed = (apiBase || API_BASE_DEFAULT).trim().replace(/\/$/, '') || API_BASE_DEFAULT;
  const p = path.startsWith('/') ? path : `/${path}`;
  const envDefault = (import.meta.env.VITE_PAMPAS_API_BASE || API_BASE_DEFAULT).trim().replace(
    /\/$/,
    '',
  );
  if (import.meta.env.DEV && trimmed === envDefault) {
    return p;
  }
  return `${trimmed}${p}`;
}

export async function fetchJson(apiBase, path) {
  const url = resolveFetchUrl(apiBase, path);
  const resp = await fetch(url, { method: 'GET' });
  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`HTTP ${resp.status} @ ${path}\n${text}`);
  }
  const lastFetch = new Date().toLocaleString();
  const json = await resp.json();
  return { json, lastFetch };
}

export async function fetchHealth(apiBase) {
  const { json, lastFetch } = await fetchJson(apiBase, '/api/index-view/health');
  return { health: json, lastFetch };
}

export async function fetchMatches(apiBase) {
  const { json, lastFetch } = await fetchJson(apiBase, '/api/index-view/matches');
  const unwrapped = unwrapMatchesResponse(json);
  const matches = unwrapped.matches.map(normalizeMatchListItem);
  return { matches, matchesMeta: unwrapped, lastFetch };
}

export async function fetchMatchDetail(apiBase, matchId) {
  const path = `/api/index-view/matches/${encodeURIComponent(matchId)}`;
  const { json, lastFetch } = await fetchJson(apiBase, path);
  const detail = normalizeDetail(json);
  return { detail, raw: json, lastFetch };
}

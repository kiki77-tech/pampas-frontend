/**
 * 单机构图：仅单机构 P0.10B 趋势 + 标量参考线（不用 match_trend_curve）。
 * Pampas 图：仅 match_trend_curve 拟合序列（独立面板）。
 */

import { mapTrendPointsToSeries } from '../api/detailAdapter.js';

/** @typedef {'SINGLE_BOOK_TREND_SERIES'|'SINGLE_BOOK_TREND_SCALAR'|'NO_TREND_DATA'} SingleBookTrendSource */
/** @typedef {'PAMPAS_SERIES'|'PAMPAS_WAITING'|'PAMPAS_EMPTY'} PampasTrendSource */

const BOOK_MATCH_KEYS = ['book', 'book_name', 'institution', 'label', 'name', 'key'];

function normalizeBookKey(s) {
  return String(s ?? '').trim().toLowerCase();
}

export function trendIndexObj(detail) {
  return detail?.trend_index && typeof detail.trend_index === 'object' ? detail.trend_index : {};
}

export function isPampasTrendReady(detail) {
  if (detail?.pampas_trend?.ready) return true;
  const ti = trendIndexObj(detail);
  const ver = String(detail?.trend_series_version ?? ti.trend_series_version ?? '').toLowerCase();
  const curve = detail?.pampas_trend?.curve ?? detail?.match_trend_curve ?? ti.match_trend_curve;
  if (!Array.isArray(curve) || !curve.length) return false;
  if (
    ver === 'pampas_v0_1' ||
    ver === 'pampas_v0_2' ||
    ver.startsWith('pampas_v0_') ||
    ti.pampas_trend_index === true
  ) {
    return true;
  }
  return curve.some((p) => String(p?.series ?? '').toLowerCase().startsWith('pampas_v0_'));
}

export function pampasTrendCurveFromDetail(detail) {
  const pt = detail?.pampas_trend;
  if (pt?.ready && Array.isArray(pt.curve) && pt.curve.length) return pt.curve;
  if (!isPampasTrendReady(detail)) return [];
  return detail?.match_trend_curve ?? detail?.trend_index?.match_trend_curve ?? [];
}

function curveMatchesBook(curve, selectedBook) {
  const want = normalizeBookKey(selectedBook);
  if (!want) return false;
  for (const k of BOOK_MATCH_KEYS) {
    if (curve && curve[k] != null && normalizeBookKey(curve[k]) === want) return true;
  }
  return false;
}

function pickSingleBookTrendSeries(raw, selectedBook) {
  if (raw == null) return null;
  const list = Array.isArray(raw) ? raw : [];
  for (const item of list) {
    if (!item || typeof item !== 'object' || !Array.isArray(item.points) || !item.points.length) {
      continue;
    }
    if (curveMatchesBook(item, selectedBook)) {
      return mapTrendPointsToSeries(item.points);
    }
  }
  if (list.length === 1) {
    const only = list[0];
    if (only?.points?.length) return mapTrendPointsToSeries(only.points);
  }
  return null;
}

export function seriesFromMatchTrendCurve(detail) {
  const raw = detail?.match_trend_curve ?? detail?.trend_index?.match_trend_curve ?? null;
  if (Array.isArray(raw) && raw.length) return mapTrendPointsToSeries(raw);
  if (raw && typeof raw === 'object' && Array.isArray(raw.points)) {
    return mapTrendPointsToSeries(raw.points);
  }
  return null;
}

function extractScalarTrendValue(detail) {
  const ti = trendIndexObj(detail);
  const v = ti.value;
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  return null;
}

/** 单机构指数走势图用：不含 Pampas / match_trend_curve */
export function resolveTrendDrawing(detail, curve, selectedBook = '') {
  const book = selectedBook || curve?.book || detail?.selected_book_default || '';
  const ti = trendIndexObj(detail);

  const fromSb = pickSingleBookTrendSeries(
    detail?.single_book_trend_curves ?? ti.single_book_trend_curves,
    book,
  );
  if (fromSb?.length) {
    return { mode: 'series', series: fromSb, aligned: false, source: 'SINGLE_BOOK_TREND_SERIES' };
  }

  const scalar = extractScalarTrendValue(detail);
  if (scalar != null) {
    return { mode: 'scalar', value: scalar, aligned: false, source: 'SINGLE_BOOK_TREND_SCALAR' };
  }

  return { mode: 'none', aligned: false, source: 'NO_TREND_DATA' };
}

/** Pampas 趋势指数独立图：仅拟合后的 match_trend_curve */
export function resolvePampasTrendDrawing(detail) {
  const ti = trendIndexObj(detail);
  const anchorBook = ti.anchor_book ? String(ti.anchor_book) : '';
  const trendSeriesVersion = String(detail?.trend_series_version ?? ti.trend_series_version ?? '');

  if (!isPampasTrendReady(detail)) {
    return {
      mode: 'none',
      source: 'PAMPAS_WAITING',
      anchorBook,
      trendSeriesVersion,
      hint: '等待后端输出 Pampas 拟合曲线（trend_series_version=pampas_v0_1）',
    };
  }

  const series = seriesFromMatchTrendCurve(detail);
  if (series?.length) {
    return {
      mode: 'series',
      series,
      source: 'PAMPAS_SERIES',
      anchorBook,
      trendSeriesVersion,
    };
  }

  return {
    mode: 'none',
    source: 'PAMPAS_EMPTY',
    anchorBook,
    trendSeriesVersion,
    hint: 'Pampas 已标记就绪，但 match_trend_curve 无有效点',
  };
}

export function nearestTrendPoint(series, dataX) {
  if (!Array.isArray(series) || !series.length || !Number.isFinite(dataX)) return null;
  let best = null;
  let bestD = Infinity;
  for (const p of series) {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    const d = Math.abs(p.x - dataX);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

export function pampasTooltipLines(raw) {
  if (!raw || typeof raw !== 'object') return [];
  const lines = [];
  const cnt = raw.books_used_count;
  if (cnt != null && cnt !== '') lines.push(`参与拟合机构数：${cnt}`);
  if (raw.books_used) lines.push(`参与机构：${raw.books_used}`);
  const lag = raw.max_observation_lag_sec;
  if (typeof lag === 'number' && Number.isFinite(lag) && lag > 0) {
    lines.push(`最久观测滞后：${(lag / 3600).toFixed(2)} 小时`);
  }
  const consensus = raw.consensus_trend_index_0_100;
  if (typeof consensus === 'number' && Number.isFinite(consensus)) {
    lines.push(`共识趋势：${consensus.toFixed(2)}`);
  }
  return lines;
}

export function getTrendDebugInfo(detail, curve, selectedBook = '') {
  const td = resolveTrendDrawing(detail, curve, selectedBook);
  const pd = resolvePampasTrendDrawing(detail);
  const ti = trendIndexObj(detail);
  const wdlN = Array.isArray(curve?.points) ? curve.points.length : 0;
  const trendN = td.mode === 'series' && td.series ? td.series.length : 0;
  const pampasN = pd.mode === 'series' && pd.series ? pd.series.length : 0;
  return {
    trend_series_version: detail?.trend_series_version ?? ti.trend_series_version ?? '—',
    pampas_trend_index: ti.pampas_trend_index === true ? '是' : '否',
    anchor_book: ti.anchor_book || '—',
    singleBookTrendSource: td.source,
    singleBookTrendPointCount: trendN,
    pampasPanelSource: pd.source,
    pampasTrendPointCount: pampasN,
    wdlPointCount: wdlN,
    apiShape: detail?._apiShape ?? '—',
    pampasReady: isPampasTrendReady(detail) ? '是' : '否',
  };
}

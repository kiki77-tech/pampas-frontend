/**
 * 将 readonly API 返回的 frontend_index_detail.json（v0.1 契约）
 * 规范为页面组件沿用的视图模型（兼容旧字段名）。
 */

import { extractMatchTeams } from '../utils/matchDisplay.js';

function toNum(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** 与生成脚本一致：以曲线首点时间为 0，换算相对小时 */
function relativeHoursFromPoints(points, timeKey = 't_main_bucket') {
  let firstT = null;
  for (const p of points) {
    const t = toNum(p[timeKey]) ?? toNum(p.time) ?? toNum(p.observation_time);
    if (t != null) {
      firstT = firstT == null ? t : Math.min(firstT, t);
    }
  }
  return points.map((p, i) => {
    const t = toNum(p.t_main_bucket) ?? toNum(p.time) ?? toNum(p.observation_time);
    let rel =
      typeof p.relative_hour === 'number' && Number.isFinite(p.relative_hour)
        ? p.relative_hour
        : null;
    if (rel == null && t != null && firstT != null) {
      rel = (t - firstT) / 3600;
    }
    if (rel == null) rel = i;
    return rel;
  });
}

function normalizeBookCurvePoints(points) {
  if (!Array.isArray(points) || !points.length) return [];
  const relHours = relativeHoursFromPoints(points);
  return points
    .map((p, i) => {
      const y =
        toNum(p.final_single_book_wdl_index) ??
        toNum(p.index_0_100) ??
        toNum(p.final_single_book_wdl_index_0_100);
      if (y == null) return null;
      return {
        ...p,
        relative_hour: relHours[i],
        final_single_book_wdl_index: y,
      };
    })
    .filter(Boolean);
}

/** @param {object[]} bookCurves */
export function normalizeBookCurves(bookCurves) {
  if (!Array.isArray(bookCurves)) return [];
  return bookCurves.map((curve) => {
    const pts = normalizeBookCurvePoints(curve.points || []);
    const first = pts[0];
    const last = pts[pts.length - 1];
    const latest = (curve.latest || {});
    return {
      book: curve.book || '',
      points: pts,
      point_count: curve.point_count ?? pts.length,
      start_value:
        toNum(curve.start_value) ??
        toNum(curve.first_index_0_100) ??
        (first ? first.final_single_book_wdl_index : null),
      end_value:
        toNum(curve.end_value) ??
        toNum(curve.index_0_100) ??
        (last ? last.final_single_book_wdl_index : null),
      net_move:
        toNum(curve.net_move) ??
        (first && last ? last.final_single_book_wdl_index - first.final_single_book_wdl_index : null),
      direction: curve.direction || '',
    };
  });
}

/**
 * 将 match_trend_curve / 带点列的 trend 序列转为 {x,y}[]
 * 横轴优先 hours_from_start（Pampas），否则 t_main_bucket 相对小时。
 */
export function mapTrendPointsToSeries(points) {
  if (!Array.isArray(points) || !points.length) return null;
  const relHours = relativeHoursFromPoints(points);
  const out = [];
  points.forEach((p, i) => {
    const y =
      toNum(p.trend_index_0_100) ??
      toNum(p.trend_index) ??
      toNum(p.trend_value) ??
      toNum(p.index_0_100);
    if (y == null) return;
    // 比赛级拟合曲线：横轴用 t_main_bucket 相对小时（单调）；勿用各书商局部 hours_from_start。
    const x = relHours[i] ?? toNum(p.hours_from_start);
    out.push({
      x,
      y,
      raw: p,
    });
  });
  if (!out.length) return null;
  out.sort((a, b) => a.x - b.x);
  return out;
}

function isIsoTimestamp(v) {
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v.trim());
}

/** 0~1 的新鲜占比；后端 v0.1 当前 JSON 通常未输出，勿把 review.freshness 时间戳当占比 */
function pickFreshAcceptableRatio(rev, mb) {
  const candidates = [
    mb?.fresh_acceptable_ratio,
    rev?.fresh_acceptable_ratio,
    rev?.stale_risk?.fresh_acceptable_ratio,
  ];
  for (const c of candidates) {
    const n = toNum(c);
    if (n != null && n >= 0 && n <= 1) return n;
  }
  return null;
}

function pickDataGeneratedAt(rev) {
  const f = rev?.freshness;
  if (isIsoTimestamp(f)) return f;
  return null;
}

function lastWdlBookCount(mb) {
  const curve = mb?.curve;
  if (!Array.isArray(curve) || !curve.length) return null;
  const last = curve[curve.length - 1];
  return toNum(last.wdl_book_count);
}

/**
 * 已是旧版扁平结构时原样返回（便于过渡）
 */
function isLegacyDetail(raw) {
  return (
    raw &&
    typeof raw === 'object' &&
    Array.isArray(raw.book_curves) &&
    !raw.single_book
  );
}

/**
 * @param {object} raw API detail JSON
 * @returns {object|null} 视图模型
 */
export function normalizeDetail(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (isLegacyDetail(raw)) {
    return { ...raw, _apiShape: 'legacy_flat' };
  }

  const meta = raw.match_meta || {};
  const teams = extractMatchTeams({ match_meta: meta, ...raw });
  const sb = raw.single_book || {};
  const ti = raw.trend_index || {};
  const mb = raw.multi_book_index || {};
  const fused = raw.fused_index || {};
  const rev = raw.review || {};

  const bookCurves = normalizeBookCurves(sb.book_curves);
  const latestByBook = Array.isArray(sb.latest_by_book) ? sb.latest_by_book : [];

  bookCurves.forEach((c) => {
    const lat = latestByBook.find(
      (x) => String(x.book || '').toLowerCase() === String(c.book || '').toLowerCase(),
    );
    if (lat) {
      if (c.end_value == null) c.end_value = toNum(lat.index_0_100);
      if (c.net_move == null) c.net_move = toNum(lat.net_move);
      if (!c.point_count) c.point_count = lat.point_count;
    }
  });

  const matchTrendCurve = Array.isArray(ti.match_trend_curve) ? ti.match_trend_curve : [];
  const singleBookTrendMeta = Array.isArray(ti.single_book_trend_curves)
    ? ti.single_book_trend_curves
    : [];

  const pampasSeriesVersion = String(ti.trend_series_version ?? '').toLowerCase();
  const pampasFromPoints = matchTrendCurve.some(
    (p) => String(p?.series ?? '').toLowerCase() === 'pampas_v0_1',
  );
  const pampasReady =
    (pampasSeriesVersion === 'pampas_v0_1' || ti.pampas_trend_index === true || pampasFromPoints) &&
    matchTrendCurve.length > 0;
  const pampasCurve = pampasReady ? matchTrendCurve : [];
  const pampasLast = pampasCurve.length ? pampasCurve[pampasCurve.length - 1] : null;
  const pampasValue =
    toNum(pampasLast?.trend_index_0_100) ??
    (pampasReady ? toNum(ti.value) : null);

  const warnings = [
    ...(Array.isArray(rev.audit_flags) ? rev.audit_flags : []),
    ...(Array.isArray(rev.async_flags) ? rev.async_flags : []),
    ...(Array.isArray(mb.audit_flags) ? mb.audit_flags : []),
  ];

  return {
    _apiShape: 'frontend_index_detail_v0_1',
    _raw: raw,
    match_id: String(raw.match_id ?? ''),
    match: {
      match_id: String(raw.match_id ?? ''),
      home_team: teams.home_team,
      away_team: teams.away_team,
      kickoff_time: teams.kickoff_time,
      kickoff_raw: teams.kickoff_raw,
      source: meta.source ?? '',
    },
    book_curves: bookCurves,
    latest_by_book: latestByBook,
    selected_book_default: sb.selected_book ?? ti.selected_book ?? null,
    single_book: sb,
    trend_series_version: ti.trend_series_version ?? '—',
    single_book_trend_curves: singleBookTrendMeta,
    match_trend_curve: matchTrendCurve,
    pampas_trend: {
      ready: pampasReady,
      curve: pampasCurve,
      value: pampasValue,
      trend_series_version: pampasReady ? ti.trend_series_version || 'pampas_v0_1' : '',
      anchor_book: ti.anchor_book ?? '',
      pampas_trend_index: ti.pampas_trend_index === true || pampasFromPoints,
    },
    trend_index: {
      value: ti.value,
      trend_side: ti.trend_side ?? ti.direction_state ?? '',
      trend_state: ti.trend_state ?? ti.strength_bucket ?? '',
      status: ti.status,
      direction_state: ti.direction_state,
      strength_bucket: ti.strength_bucket,
      trend_series_version: ti.trend_series_version ?? '',
      pampas_trend_index: ti.pampas_trend_index === true,
      anchor_book: ti.anchor_book ?? '',
      match_trend_curve: matchTrendCurve,
    },
    final_index: {
      value: fused.value ?? mb.value ?? mb.final_multi_book_wdl_index_0_100,
      axis: fused.trend_weight != null ? fused.trend_weight : null,
      side: mb.strength_bucket ?? '',
      strength_bucket: mb.strength_bucket ?? fused.status ?? '',
      human_label: mb.strength_label_cn ?? '',
    },
    multi_book_index: {
      value: mb.value ?? mb.final_multi_book_wdl_index_0_100,
      final_multi_book_wdl_index_0_100: mb.final_multi_book_wdl_index_0_100,
      effective_book_count: lastWdlBookCount(mb),
      fresh_acceptable_ratio: pickFreshAcceptableRatio(rev, mb),
      data_generated_at: pickDataGeneratedAt(rev),
      stale_risk_bucket: mb.stale_risk_bucket ?? rev.stale_risk ?? '',
      strength_bucket: mb.strength_bucket,
      strength_label_cn: mb.strength_label_cn,
      state: mb.state,
      direction: mb.strength_bucket,
      curve: Array.isArray(mb.curve) ? mb.curve : [],
    },
    fused_index: fused,
    review: {
      ...rev,
      data_generated_at: pickDataGeneratedAt(rev),
      fresh_acceptable_ratio: pickFreshAcceptableRatio(rev, mb),
    },
    review_flags: {
      priority: mb.review_bucket ?? rev.review_bucket ?? '',
      reasons: Array.isArray(rev.review_flags) ? rev.review_flags : [],
      warnings,
    },
    contracts: raw.contracts || {},
    _contract_validation: raw._contract_validation,
  };
}

/**
 * GET /api/index-view/matches 响应解包
 * @returns {{ ok: boolean, status: string, matches: object[] }}
 */
export function unwrapMatchesResponse(json) {
  if (Array.isArray(json)) {
    return { ok: true, status: 'OK', matches: json };
  }
  if (json && typeof json === 'object') {
    return {
      ok: json.ok !== false,
      status: json.status || 'OK',
      matches: Array.isArray(json.matches) ? json.matches : [],
    };
  }
  return { ok: false, status: 'INVALID', matches: [] };
}

/**
 * 列表项 → 下拉展示用
 */
export function normalizeMatchListItem(m) {
  if (!m || typeof m !== 'object') return { match_id: '' };
  const teams = extractMatchTeams(m);
  return {
    match_id: String(m.match_id ?? ''),
    status: m.status ?? '',
    home: m.home,
    away: m.away,
    kickoff_ts: m.kickoff_ts,
    home_team: teams.home_team,
    away_team: teams.away_team,
    kickoff_time: teams.kickoff_time,
    kickoff_raw: teams.kickoff_raw,
    final_index_value: m.final_index_value ?? m.multi_book_value ?? null,
  };
}

/**
 * health 响应补 match_count（契约里 health 无 match_count，由列表长度推导）
 */
export function enrichHealth(health, matchCount) {
  const h = health && typeof health === 'object' ? { ...health } : { ok: false };
  if (h.match_count == null && matchCount != null) {
    h.match_count = matchCount;
  }
  return h;
}

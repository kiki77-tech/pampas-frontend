import { fmtDateTime } from './formatters.js';

function pickFirstString(...values) {
  for (const v of values) {
    if (v == null || v === '') continue;
    const s = String(v).trim();
    if (s) return s;
  }
  return '';
}

/**
 * 从列表项 / detail.match / 原始 match_meta 提取主客队与开赛时间。
 * 兼容当前契约 home/away/kickoff_ts 及常见别名。
 */
export function extractMatchTeams(source) {
  if (!source || typeof source !== 'object') {
    return { home_team: '', away_team: '', kickoff_time: '', kickoff_raw: '' };
  }
  const meta = source.match_meta && typeof source.match_meta === 'object' ? source.match_meta : {};
  const kickoffRaw = pickFirstString(
    meta.kickoff_ts,
    meta.kickoff_time,
    meta.kickoff,
    source.kickoff_ts,
    source.kickoff_time,
    source.kickoff,
  );
  return {
    home_team: pickFirstString(
      meta.home,
      meta.home_team,
      meta.home_name,
      meta.team_home,
      source.home,
      source.home_team,
      source.home_name,
    ),
    away_team: pickFirstString(
      meta.away,
      meta.away_team,
      meta.away_name,
      meta.team_away,
      source.away,
      source.away_team,
      source.away_name,
    ),
    kickoff_time: fmtDateTime(kickoffRaw) || kickoffRaw,
    kickoff_raw: kickoffRaw,
  };
}

/** 「主队 vs 客队」 */
export function formatVsLabel(home, away) {
  const h = String(home ?? '').trim();
  const a = String(away ?? '').trim();
  if (h && a) return `${h} vs ${a}`;
  if (h) return h;
  if (a) return a;
  return '';
}

/** 顶栏 / 标题：编号 + 对阵 */
export function formatMatchTitle(matchId, home, away) {
  const id = String(matchId ?? '').trim();
  const vs = formatVsLabel(home, away);
  if (id && vs) return `${id} · ${vs}`;
  if (vs) return vs;
  return id || '—';
}

/** 合并 detail 与列表项，detail 优先 */
export function mergeMatchDisplay(detailMatch, listItem, matchId = '') {
  const fromDetail = extractMatchTeams(detailMatch || {});
  const fromList = extractMatchTeams(listItem || {});
  return {
    match_id: String(detailMatch?.match_id ?? listItem?.match_id ?? matchId ?? ''),
    home_team: fromDetail.home_team || fromList.home_team,
    away_team: fromDetail.away_team || fromList.away_team,
    kickoff_time: fromDetail.kickoff_time || fromList.kickoff_time,
    kickoff_raw: fromDetail.kickoff_raw || fromList.kickoff_raw,
    status: listItem?.status ?? '',
    source: detailMatch?.source ?? listItem?.source ?? '',
  };
}

/** 下拉搜索：编号 + 队名 */
export function matchSearchHaystack(m) {
  const parts = [
    m?.match_id,
    m?.home_team,
    m?.away_team,
    m?.home,
    m?.away,
  ];
  return parts
    .filter((x) => x != null && x !== '')
    .map((x) => String(x).toLowerCase())
    .join(' ');
}

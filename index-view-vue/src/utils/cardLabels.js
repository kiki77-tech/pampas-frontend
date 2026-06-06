import { labelEnum, trendStateSummaryZh, staleRiskZh } from './zhLabels.js';

/** 融合指数方向 / 区间短标签 */
export function fusionZoneTag(fi) {
  if (!fi || typeof fi !== 'object') return '—';
  if (fi.human_label) return String(fi.human_label);
  const bucket = labelEnum(fi.strength_bucket) || fi.strength_bucket;
  const side = labelEnum(fi.side) || fi.side;
  const parts = [side, bucket].filter(Boolean);
  return parts.length ? parts.join(' / ') : '—';
}

/** 兼容旧引用：趋势卡片主标签改由 App 传 trendDirectionZh；此处保留为摘要缩写 */
export function trendZoneTag(ti) {
  if (!ti || typeof ti !== 'object') return '—';
  const sum = trendStateSummaryZh(ti.trend_state);
  if (sum) return sum.length > 72 ? `${sum.slice(0, 72)}…` : sum;
  return labelEnum(ti.trend_side) || '—';
}

/** 多机构侧 / 陈旧风险等 */
export function multiZoneTag(multi) {
  if (!multi || typeof multi !== 'object') return '—';
  if (multi.strength_label_cn) return String(multi.strength_label_cn);
  const stale = staleRiskZh(multi.stale_risk_bucket);
  const parts = [multi.direction, multi.consensus_side, multi.side]
    .filter(Boolean)
    .map((p) => labelEnum(p) || p);
  if (stale && stale !== '—') parts.push(stale);
  return parts.length ? parts.join(' / ') : '—';
}

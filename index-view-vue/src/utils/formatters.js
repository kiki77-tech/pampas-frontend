/**
 * 展示用格式化（指数等数值），不涉及概率或赛果。
 */
export function fmt(value) {
  if (value === null || value === undefined || value === '') return '';
  return typeof value === 'number' ? value.toFixed(4) : String(value);
}

/** 坐标轴等：最多 decimals 位小数 */
export function fmtFixed(value, decimals = 2) {
  if (value === null || value === undefined || value === '') return '';
  if (typeof value !== 'number' || !Number.isFinite(value)) return String(value);
  return value.toFixed(decimals);
}

/** 展示用整数（如机构数） */
export function fmtInt(value) {
  if (value === null || value === undefined || value === '') return '';
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return String(value);
  return String(Math.round(n));
}

/** 新鲜占比 0~1 → 百分比文案 */
export function fmtFreshRatio(value) {
  if (value === null || value === undefined || value === '') return '';
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n) || n < 0 || n > 1) return '';
  return `${(n * 100).toFixed(1)}%`;
}

/** ISO 时间 → 本地可读 */
export function fmtDateTime(value) {
  if (value === null || value === undefined || value === '') return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('zh-CN', { hour12: false });
}

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (m) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]),
  );
}

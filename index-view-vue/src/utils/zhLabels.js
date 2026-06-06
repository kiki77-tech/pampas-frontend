/**
 * 业务枚举 / 英文字段 → 客户可读中文（统一映射）
 */

const MAP = {
  // 趋势侧
  HOME_SIDE: '主侧',
  AWAY_SIDE: '客侧',
  SIDEWAYS: '横盘观望',
  HOME_TREND_UP: '主侧趋势上行',
  AWAY_TREND_UP: '客侧趋势上行',
  MIXED_OR_VOLATILE: '震荡或波动',
  LOW_COVERAGE: '覆盖不足',
  BLOCKED_NO_TREND: '趋势不可用',
  STRONG_TREND: '强趋势',
  MEDIUM_TREND: '中等趋势',
  WEAK_TREND: '弱趋势',
  NOISY_TREND: '噪声较大',
  BLOCKED: '不可用',
  DRAW_SIDE: '平局侧重',
  NEUTRAL: '中性',
  // 区间 / 强度
  CENTER_DRAW_ZONE: '中轴观望区',
  MIDDLE_HOME_SIDE: '主侧偏弱倾向',
  MIDDLE_AWAY_SIDE: '客侧偏弱倾向',
  HOME_LEAN: '主胜倾向',
  AWAY_LEAN: '客胜倾向',
  STRONG_HOME: '主胜强倾向',
  STRONG_AWAY: '客胜强倾向',
  // 审阅
  LOW_REVIEW: '低审阅',
  MEDIUM_REVIEW: '中等审阅',
  HIGH_REVIEW: '高审阅',
  NORMAL_REVIEW: '常规审阅',
  P0: '低审阅',
  P1: '一般关注',
  P2: '重点关注',
  P3: '优先处理',
  NONE: '低审阅',
  // 陈旧
  LOW_STALE_RISK: '数据较新',
  MEDIUM_STALE_RISK: '部分盘口偏旧，建议复核',
  HIGH_STALE_RISK: '数据陈旧风险较高',
  // 审阅原因 / 警告（枚举码）
  EDGE_STRENGTH_AREA: '指数处在边界强度区',
  EXTREME_INDEX_AREA: '指数处在极端区间',
  LOW_POINT_COUNT: '可用点数偏少',
  MEDIUM_STALE_REVIEW_REQUIRED: '部分盘口新鲜度一般，建议结合曲线复核',
  MULTI_BOOK_DISPLAY_USES_LAST_BUCKET_LOW_COVERAGE: '多机构指数采用末桶低覆盖展示',
  MULTI_BOOK_DISPLAY_USES_GE3_BOOK_BUCKET: '多机构指数采用≥3家机构桶',
  MULTI_BOOK_DISPLAY_USES_GE5_BOOK_BUCKET: '多机构指数采用≥5家机构桶',
  AH_SIGN_CONVENTION_UNCERTAIN: '亚盘符号约定待确认',
  LOW_BOOK_COVERAGE_REVIEW: '机构覆盖偏低需复核',
  AH_SIGN_CONVENTION_REVIEW: '亚盘符号需复核',
  // trend_state 常见键（大写）
  WEAK_HOME_TREND: '主侧弱趋势',
  WEAK_AWAY_TREND: '客侧弱趋势',
  HOME_TREND: '主侧趋势',
  AWAY_TREND: '客侧趋势',
  FLAT: '横盘',
  FLAT_STABLE: '横盘稳定',
  DRAW_BIAS: '平局倾向',
  NOISE: '噪声占比',
  STABILITY: '稳定度',
  // 小写兼容
  home_side: '主侧',
  away_side: '客侧',
  sideways: '横盘观望',
  weak_home_trend: '主侧弱趋势',
  weak_away_trend: '客侧弱趋势',
  flat_stable: '横盘稳定',
};

export function labelEnum(token) {
  if (token == null || token === '') return '';
  const s = String(token).trim();
  if (MAP[s]) return MAP[s];
  const up = s.toUpperCase().replace(/-/g, '_');
  if (MAP[up]) return MAP[up];
  return s;
}

/** trend_state 单键 → 中文标签（用于「次数」摘要） */
export function trendStateKeyLabel(key) {
  if (key == null || key === '') return '';
  const raw = String(key).trim();
  if (MAP[raw]) return MAP[raw];
  const up = raw.toUpperCase().replace(/-/g, '_');
  return MAP[up] || raw.replace(/_/g, ' ');
}

/** 趋势方向一行话（来自 trend_side 等） */
export function trendDirectionZh(trendIndex) {
  if (!trendIndex || typeof trendIndex !== 'object') return '—';
  const side = trendIndex.trend_side ?? trendIndex.direction_state;
  if (!side) return '—';
  return labelEnum(side) || String(side);
}

/**
 * 趋势状态摘要：如 主侧弱趋势 8 次；客侧趋势 1 次
 */
export function trendStateSummaryZh(trendState) {
  if (trendState == null || trendState === '') return '';
  if (typeof trendState === 'string') return labelEnum(trendState) || trendState;
  if (typeof trendState !== 'object' || Array.isArray(trendState)) return '';

  const parts = [];
  for (const [k, v] of Object.entries(trendState)) {
    if (typeof v === 'number' && Number.isFinite(v)) {
      const lab = trendStateKeyLabel(k);
      parts.push(`${lab} ${v} 次`);
    } else if (typeof v === 'string' && v.trim()) {
      parts.push(`${trendStateKeyLabel(k)}：${labelEnum(v) || v}`);
    }
  }
  return parts.join('，');
}

/** 比赛列表行：判断区间 */
export function matchRowZoneLabel(m) {
  if (!m || typeof m !== 'object') return '—';
  if (m.human_label) return String(m.human_label);
  const z = labelEnum(m.strength_bucket) || labelEnum(m.final_index_zone) || labelEnum(m.zone);
  if (z) return z;
  const parts = [m.side, m.strength_bucket].filter(Boolean).map((x) => labelEnum(x) || x);
  return parts.length ? parts.join(' / ') : '—';
}

/** 审阅原因 / 警告单条 */
export function translateReviewToken(line) {
  if (line == null || line === '') return '';
  const s = String(line).trim();
  if (MAP[s]) return MAP[s];
  const up = s.toUpperCase().replace(/-/g, '_');
  if (MAP[up]) return MAP[up];
  return s;
}

export function staleRiskZh(bucket) {
  if (bucket == null || bucket === '') return '—';
  const up = String(bucket).trim().toUpperCase().replace(/-/g, '_');
  if (MAP[up]) return MAP[up];
  const low = String(bucket).toLowerCase();
  if (low.includes('high')) return MAP.HIGH_STALE_RISK;
  if (low.includes('medium')) return MAP.MEDIUM_STALE_RISK;
  if (low.includes('low')) return MAP.LOW_STALE_RISK;
  return String(bucket);
}

export function reviewPriorityZh(priority) {
  if (priority == null || priority === '') return '—';
  const p = String(priority).trim();
  const up = p.toUpperCase();
  if (MAP[up]) return MAP[up];
  const low = p.toLowerCase();
  if (low === 'p0' || low === 'none') return MAP.LOW_REVIEW;
  if (low === 'p1') return MAP.P1;
  if (low === 'p2') return MAP.P2;
  if (low === 'p3') return MAP.P3;
  return p;
}

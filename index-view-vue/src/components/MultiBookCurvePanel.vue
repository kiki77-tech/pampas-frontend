<script setup>
import { ref, computed, watch, onBeforeUnmount } from 'vue';
import { fmtFixed } from '../utils/formatters.js';
import { mapTrendPointsToSeries } from '../api/detailAdapter.js';

const props = defineProps({
  detail: { type: Object, default: null },
});

function pickMultiSeriesFromApi(detail) {
  if (!detail) return null;
  const keys = [
    'fused_index_curve',
    'trend_index_curve',
    'multi_book_curve',
    'multi_book_curves',
    'fused_curve',
    'trend_curve',
    'index_curves',
    'overlay_curves',
  ];
  for (const k of keys) {
    const v = detail[k];
    if (!v) continue;
    if (Array.isArray(v)) {
      const allPoints = v.every((s) => s && typeof s === 'object' && Array.isArray(s.points));
      if (allPoints) return { sourceKey: k, series: v };
    }
    if (v && typeof v === 'object' && Array.isArray(v.points)) {
      return { sourceKey: k, series: [v] };
    }
  }
  return null;
}

function yFromPoint(p) {
  const y =
    typeof p.final_single_book_wdl_index === 'number'
      ? p.final_single_book_wdl_index
      : typeof p.value === 'number'
        ? p.value
        : typeof p.index === 'number'
          ? p.index
          : null;
  return y != null && Number.isFinite(y) ? Math.max(0, Math.min(100, y)) : null;
}

const DEFAULT_SERIES_LABELS = ['最终融合指数', '趋势指数', '多机构胜平负指数'];

function labelForSeries(s, i) {
  const raw = String(s.label || s.name || s.book || '').toLowerCase();
  if (raw.includes('fused') || raw.includes('final')) return '最终融合指数';
  if (raw.includes('trend')) return '趋势指数';
  if (raw.includes('multi') || raw.includes('wdl')) return '多机构胜平负指数';
  return DEFAULT_SERIES_LABELS[i] || `序列 ${i + 1}`;
}

const width = 900;
const height = 280;
const pad = { l: 52, r: 28, t: 36, b: 44 };
const clipId = `mb-clip-${Math.random().toString(36).slice(2, 9)}`;
const plotW = width - pad.l - pad.r;
const plotH = height - pad.t - pad.b;

const packed = computed(() => pickMultiSeriesFromApi(props.detail));

const seriesPrepared = computed(() => {
  const palette = ['#2563eb', '#7c3aed', '#059669', '#d97706', '#db2777', '#0d9488'];
  const out = [];

  const mbCurve = props.detail?.multi_book_index?.curve;
  if (Array.isArray(mbCurve) && mbCurve.length) {
    const forMap = mbCurve.map((p) => ({
      t_main_bucket: p.t_main_bucket,
      index_0_100: p.final_multi_book_wdl_index_0_100,
    }));
    const xy = mapTrendPointsToSeries(forMap);
    if (xy?.length) {
      out.push({ label: '多机构胜平负指数', color: palette[0], xy });
    }
  }

  const fusedCurve = props.detail?.fused_index?.curve;
  if (Array.isArray(fusedCurve) && fusedCurve.length) {
    const xy = mapTrendPointsToSeries(fusedCurve);
    if (xy?.length) {
      out.push({ label: '最终融合指数', color: palette[1 % palette.length], xy });
    }
  }

  const p = packed.value;
  if (p?.series?.length) {
    p.series.forEach((s, si) => {
      const pts = s.points || [];
      const xy = pts
        .map((pt, i) => {
          const x = typeof pt.relative_hour === 'number' ? pt.relative_hour : i;
          const y = yFromPoint(pt);
          return y == null ? null : { x, y };
        })
        .filter(Boolean);
      if (xy.length) {
        out.push({
          label: labelForSeries(s, si + out.length),
          color: palette[(si + 1) % palette.length],
          xy,
        });
      }
    });
  }

  return out;
});

const hasRenderablePoints = computed(() =>
  seriesPrepared.value.some((s) => s.xy.length > 0),
);

const globalMinX = computed(() => {
  const xs = seriesPrepared.value.flatMap((s) => s.xy.map((p) => p.x));
  return xs.length ? Math.min(...xs) : 0;
});
const globalMaxX = computed(() => {
  const xs = seriesPrepared.value.flatMap((s) => s.xy.map((p) => p.x));
  return xs.length ? Math.max(...xs) : 1;
});

const viewMinX = ref(0);
const viewMaxX = ref(1);
const showSeries = ref([]);

watch(
  seriesPrepared,
  (list) => {
    showSeries.value = list.map(() => true);
    resetView();
  },
  { immediate: true },
);

function resetView() {
  const lo = globalMinX.value;
  const hi = globalMaxX.value;
  viewMinX.value = lo;
  viewMaxX.value = hi === lo ? lo + 1e-6 : hi;
}

const chartWrap = ref(null);
const svgRef = ref(null);
const isDragging = ref(false);
const lastPanClientX = ref(0);

function buildYTicks(yMin, yMax) {
  if (!Number.isFinite(yMin) || !Number.isFinite(yMax) || yMax <= yMin) {
    const c = Number(yMin) || 0;
    return [c - 1, c, c + 1];
  }
  const span = yMax - yMin;
  const target = 5;
  const rough = span / target;
  const exp = Math.floor(Math.log10(Math.max(rough, 1e-9)));
  const base = 10 ** exp;
  const mults = [1, 2, 2.5, 5, 10];
  let step = base * 10;
  for (const m of mults) {
    const s = m * base;
    if (span / s <= target + 1) {
      step = s;
      break;
    }
  }
  const start = Math.floor(yMin / step) * step;
  const ticks = [];
  for (let y = start; y <= yMax + step * 0.001; y += step) {
    if (y >= yMin - 1e-9 && y <= yMax + 1e-9) ticks.push(Number(y.toFixed(8)));
    if (ticks.length > 10) break;
  }
  return ticks.length ? ticks : [yMin, yMax];
}

const chartPack = computed(() => {
  const list = seriesPrepared.value;
  const vx0 = viewMinX.value;
  const vx1 = viewMaxX.value;
  const spanX = vx1 - vx0 || 1;
  const inWin = (x) => x >= vx0 - 1e-9 && x <= vx1 + 1e-9;

  const ys = [];
  list.forEach((s, si) => {
    if (!showSeries.value[si]) return;
    s.xy.filter((p) => inWin(p.x)).forEach((p) => ys.push(p.y));
  });

  if (!ys.length) {
    return { clipId, gridLines: [], lines: [] };
  }

  let yMin = Math.min(...ys);
  let yMax = Math.max(...ys);
  if (yMax === yMin) {
    yMin -= 1;
    yMax += 1;
  }
  const padY = (yMax - yMin) * 0.08;
  yMin -= padY;
  yMax += padY;

  const mapX = (x) => pad.l + ((x - vx0) / spanX) * plotW;
  const mapY = (y) => pad.t + plotH - ((y - yMin) / (yMax - yMin)) * plotH;

  const gridYs = buildYTicks(yMin, yMax).filter((g) => g > yMin - 1e-6 && g < yMax + 1e-6);
  const gridLines = gridYs.map((gv) => ({
    y: Number(mapY(gv).toFixed(2)),
    label: fmtFixed(gv, 2),
  }));

  const lines = list.map((s, si) => {
    if (!showSeries.value[si]) return { poly: '', label: s.label, color: s.color, empty: true };
    const poly = s.xy.map((p) => `${mapX(p.x).toFixed(2)},${mapY(p.y).toFixed(2)}`).join(' ');
    return { poly, label: s.label, color: s.color, empty: !poly };
  });

  return { clipId, gridLines, lines, yMin, yMax };
});

const tooltip = ref({ visible: false, left: 0, top: 0, lines: [] });

function dataXFromEvent(e) {
  const svg = svgRef.value;
  if (!svg) return null;
  const rect = svg.getBoundingClientRect();
  const vb = svg.viewBox.baseVal;
  const rel = (e.clientX - rect.left) / rect.width;
  const svgX = vb.x + rel * vb.width;
  const t = (svgX - pad.l) / plotW;
  if (t < 0 || t > 1) return null;
  return viewMinX.value + t * (viewMaxX.value - viewMinX.value);
}

function nearestPointGlobal(dataX) {
  let best = null;
  let bestD = Infinity;
  seriesPrepared.value.forEach((s, si) => {
    if (!showSeries.value[si]) return;
    s.xy.forEach((p) => {
      const d = Math.abs(p.x - dataX);
      if (d < bestD) {
        bestD = d;
        best = { series: s.label, x: p.x, y: p.y, si };
      }
    });
  });
  return best;
}

function onLayerMouseMove(e) {
  if (isDragging.value) return;
  const wrap = chartWrap.value;
  const svg = svgRef.value;
  if (!wrap || !svg || !seriesPrepared.value.length) {
    tooltip.value = { visible: false, left: 0, top: 0, lines: [] };
    return;
  }
  const dataX = dataXFromEvent(e);
  if (dataX == null) {
    tooltip.value = { visible: false, left: 0, top: 0, lines: [] };
    return;
  }
  const hit = nearestPointGlobal(dataX);
  if (!hit) {
    tooltip.value = { visible: false, left: 0, top: 0, lines: [] };
    return;
  }
  const lines = [
    `距首条观测（小时）：${fmtFixed(hit.x, 2)}`,
    `曲线：${hit.series}`,
    `指数值：${fmtFixed(hit.y, 2)}`,
  ];
  const br = wrap.getBoundingClientRect();
  tooltip.value = {
    visible: true,
    left: Math.min(e.clientX - br.left + 14, br.width - 200),
    top: Math.min(e.clientY - br.top + 14, br.height - 100),
    lines,
  };
}

function onMouseLeave() {
  if (!isDragging.value) tooltip.value = { visible: false, left: 0, top: 0, lines: [] };
}

function onWheel(e) {
  e.preventDefault();
  if (!seriesPrepared.value.length) return;
  const dataX = dataXFromEvent(e);
  if (dataX == null) return;
  const dataMin = globalMinX.value;
  const dataMax = globalMaxX.value;
  const fullSpan = Math.max(dataMax - dataMin, 1e-9);
  let span = viewMaxX.value - viewMinX.value;
  const factor = e.deltaY > 0 ? 1.1 : 0.9;
  let newSpan = span * factor;
  const minSpan = fullSpan * 0.06;
  newSpan = Math.min(Math.max(newSpan, minSpan), fullSpan);
  let newMin = dataX - ((dataX - viewMinX.value) / span) * newSpan;
  let newMax = newMin + newSpan;
  if (newMin < dataMin) {
    newMin = dataMin;
    newMax = newMin + newSpan;
  }
  if (newMax > dataMax) {
    newMax = dataMax;
    newMin = newMax - newSpan;
  }
  viewMinX.value = newMin;
  viewMaxX.value = newMax;
}

function onWindowMouseMove(e) {
  if (!isDragging.value) return;
  const svg = svgRef.value;
  if (!svg || !seriesPrepared.value.length) return;
  const rect = svg.getBoundingClientRect();
  const plotPx = rect.width * (plotW / width);
  const dx = e.clientX - lastPanClientX.value;
  lastPanClientX.value = e.clientX;
  const dataSpan = viewMaxX.value - viewMinX.value;
  const dataMin = globalMinX.value;
  const dataMax = globalMaxX.value;
  const deltaData = -(dx / Math.max(plotPx, 1)) * dataSpan;
  let newMin = viewMinX.value + deltaData;
  let newMax = viewMaxX.value + deltaData;
  if (newMin < dataMin) {
    newMin = dataMin;
    newMax = newMin + dataSpan;
  }
  if (newMax > dataMax) {
    newMax = dataMax;
    newMin = newMax - dataSpan;
  }
  viewMinX.value = newMin;
  viewMaxX.value = newMax;
}

function onWindowMouseUp() {
  isDragging.value = false;
  window.removeEventListener('mousemove', onWindowMouseMove);
  window.removeEventListener('mouseup', onWindowMouseUp);
}

function onChartMouseDown(e) {
  if (e.button !== 0) return;
  if (!seriesPrepared.value.length) return;
  isDragging.value = true;
  lastPanClientX.value = e.clientX;
  window.addEventListener('mousemove', onWindowMouseMove);
  window.addEventListener('mouseup', onWindowMouseUp);
  tooltip.value = { visible: false, left: 0, top: 0, lines: [] };
  e.preventDefault();
}

function toggleSeries(i) {
  const next = [...showSeries.value];
  next[i] = !next[i];
  showSeries.value = next;
}

onBeforeUnmount(() => {
  window.removeEventListener('mousemove', onWindowMouseMove);
  window.removeEventListener('mouseup', onWindowMouseUp);
});
</script>

<template>
  <section class="panel curve-shell">
    <h3>多机构指数走势</h3>
    <template v-if="!detail">
      <p class="curve-hint">暂无数据</p>
    </template>
    <template v-else-if="!hasRenderablePoints">
      <p class="curve-hint ph-main">
        当前接口暂未提供多机构时间序列。接入 multi_book_index.curve 或 fused_index.curve
        后将在此展示多机构胜平负指数与融合指数走势对比。
      </p>
    </template>
    <template v-else>
      <div class="head-row">
        <p class="sub">可滚轮缩放、拖拽平移时间轴，点击下方图例开关各条曲线。</p>
        <div class="toolbar">
          <button type="button" class="btn-reset" @click="resetView">重置视图</button>
        </div>
      </div>
      <div class="legend">
        <button
          v-for="(s, i) in seriesPrepared"
          :key="'lg' + i"
          type="button"
          class="leg-btn"
          :class="{ off: !showSeries[i] }"
          :style="{ borderColor: showSeries[i] ? s.color : undefined, color: showSeries[i] ? s.color : undefined }"
          @click="toggleSeries(i)"
        >
          {{ s.label }}
        </button>
      </div>
      <div
        ref="chartWrap"
        class="curve-box"
        :class="{ 'is-panning': isDragging }"
        @wheel="onWheel"
        @mousemove="onLayerMouseMove"
        @mouseleave="onMouseLeave"
      >
        <svg
          ref="svgRef"
          :viewBox="`0 0 ${width} ${height}`"
          preserveAspectRatio="none"
          class="chart-svg"
          aria-label="多机构指数走势"
          @mousedown="onChartMouseDown"
        >
          <defs>
            <clipPath :id="clipId">
              <rect :x="pad.l" :y="pad.t" :width="plotW" :height="plotH" />
            </clipPath>
          </defs>
          <line
            :x1="pad.l"
            :y1="height - pad.b"
            :x2="width - pad.r"
            :y2="height - pad.b"
            stroke="#cbd5e1"
            stroke-width="1"
          />
          <g v-for="(g, gi) in chartPack.gridLines" :key="'g' + gi">
            <line
              :x1="pad.l"
              :y1="g.y"
              :x2="width - pad.r"
              :y2="g.y"
              stroke="#e5e7eb"
              stroke-dasharray="4 4"
              stroke-width="1"
            />
            <text x="4" :y="g.y + 4" fill="#9ca3af" font-size="10">{{ g.label }}</text>
          </g>
          <g :clip-path="`url(#${chartPack.clipId})`">
            <g v-for="(ln, li) in chartPack.lines" :key="'ln' + li">
              <polyline
                v-if="ln.poly && !ln.empty"
                fill="none"
                :stroke="ln.color"
                stroke-width="1.5"
                :points="ln.poly"
              />
            </g>
          </g>
        </svg>
        <div
          v-if="tooltip.visible"
          class="tooltip"
          :style="{ left: tooltip.left + 'px', top: tooltip.top + 'px' }"
        >
          <div v-for="(ln, idx) in tooltip.lines" :key="idx" class="tt-line">{{ ln }}</div>
        </div>
      </div>
    </template>
  </section>
</template>

<style scoped>
.panel {
  background: #fff;
  border: 1px solid #d8deea;
  border-radius: 12px;
  padding: 16px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
}
h3 {
  margin: 0 0 10px;
  font-size: 16px;
}
.curve-hint {
  font-size: 13px;
  color: #6b7280;
  margin: 0;
  line-height: 1.6;
}
.ph-main {
  max-width: 640px;
}
.head-row {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 10px;
  align-items: center;
  margin-bottom: 8px;
}
.sub {
  margin: 0;
  font-size: 12px;
  color: #6b7280;
  flex: 1;
  min-width: 200px;
}
.btn-reset {
  cursor: pointer;
  border: 1px solid #d8deea;
  background: #fff;
  color: #374151;
  font-size: 12px;
  font-weight: 600;
  padding: 6px 12px;
  border-radius: 8px;
}
.btn-reset:hover {
  border-color: #2563eb;
  color: #2563eb;
}
.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 10px;
}
.leg-btn {
  cursor: pointer;
  border: 1px solid #e5e7eb;
  background: #fff;
  font-size: 12px;
  font-weight: 600;
  padding: 6px 10px;
  border-radius: 8px;
}
.leg-btn.off {
  opacity: 0.4;
}
.curve-box {
  position: relative;
  min-height: 280px;
  border: 1px dashed #d8deea;
  border-radius: 10px;
  background: #fbfcff;
  overflow: hidden;
  cursor: grab;
}
.curve-box.is-panning {
  cursor: grabbing;
  user-select: none;
}
.chart-svg {
  display: block;
  width: 100%;
  height: 280px;
  background: #fff;
}
.placeholder-inner {
  padding: 24px;
  text-align: center;
}
.ph-title {
  margin: 0 0 8px;
  font-weight: 700;
  color: #92400e;
}
.ph-body {
  margin: 0;
  font-size: 13px;
  color: #6b7280;
}
.tooltip {
  position: absolute;
  z-index: 5;
  min-width: 140px;
  max-width: 220px;
  padding: 8px 10px;
  background: rgba(255, 255, 255, 0.97);
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.08);
  font-size: 12px;
  pointer-events: none;
}
.tt-line + .tt-line {
  margin-top: 2px;
}
</style>

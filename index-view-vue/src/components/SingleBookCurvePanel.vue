<script setup>
import { ref, computed, watch, onBeforeUnmount } from 'vue';
import { fmt, fmtFixed } from '../utils/formatters.js';
import { resolveTrendDrawing } from '../utils/trendCurve.js';

const props = defineProps({
  detail: { type: Object, default: null },
  selectedBook: { type: String, default: '' },
});

const width = 900;
const height = 280;
const pad = { l: 52, r: 28, t: 32, b: 40 };
const clipId = `sb-clip-${Math.random().toString(36).slice(2, 9)}`;

const chartWrap = ref(null);
const svgRef = ref(null);

const showWdl = ref(true);
const showTrend = ref(true);
const viewMinX = ref(0);
const viewMaxX = ref(1);

const isDragging = ref(false);
const lastPanClientX = ref(0);

const curve = computed(() => {
  const books = props.detail?.book_curves || [];
  if (!books.length) return null;
  return books.find((item) => item.book === props.selectedBook) || books[0];
});

const wdlSeries = computed(() => {
  const pts = curve.value?.points || [];
  return pts
    .map((p, i) => {
      const x = typeof p.relative_hour === 'number' ? p.relative_hour : i;
      const y = typeof p.final_single_book_wdl_index === 'number' ? p.final_single_book_wdl_index : null;
      return y == null || !Number.isFinite(y) ? null : { x, y, i, raw: p };
    })
    .filter(Boolean);
});

const trendDraw = computed(() => resolveTrendDrawing(props.detail, curve.value, props.selectedBook));

const globalMinX = computed(() => {
  const xs = wdlSeries.value.map((d) => d.x);
  const td = trendDraw.value;
  if (td.mode === 'series' && Array.isArray(td.series)) {
    td.series.forEach((p) => {
      if (Number.isFinite(p.x)) xs.push(p.x);
    });
  }
  return xs.length ? Math.min(...xs) : 0;
});
const globalMaxX = computed(() => {
  const xs = wdlSeries.value.map((d) => d.x);
  const td = trendDraw.value;
  if (td.mode === 'series' && Array.isArray(td.series)) {
    td.series.forEach((p) => {
      if (Number.isFinite(p.x)) xs.push(p.x);
    });
  }
  return xs.length ? Math.max(...xs) : 1;
});

function resetView() {
  const lo = globalMinX.value;
  const hi = globalMaxX.value;
  viewMinX.value = lo;
  viewMaxX.value = hi === lo ? lo + 1e-6 : hi;
}

watch(
  [wdlSeries, () => props.selectedBook, trendDraw],
  () => {
    resetView();
  },
  { immediate: true },
);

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

const plotW = width - pad.l - pad.r;
const plotH = height - pad.t - pad.b;

const chartPack = computed(() => {
  const td = trendDraw.value;
  const vx0 = viewMinX.value;
  const vx1 = viewMaxX.value;
  const spanX = vx1 - vx0 || 1;

  const inWin = (x) => x >= vx0 - 1e-9 && x <= vx1 + 1e-9;

  const wdlIn = wdlSeries.value.filter((p) => inWin(p.x));
  const ys = [];

  if (showWdl.value) wdlIn.forEach((p) => ys.push(p.y));
  if (showTrend.value && td.mode === 'series' && Array.isArray(td.series)) {
    td.series.filter((p) => inWin(p.x) && Number.isFinite(p.y)).forEach((p) => ys.push(p.y));
  }
  if (showTrend.value && td.mode === 'scalar' && typeof td.value === 'number') {
    ys.push(td.value);
  }

  if (!ys.length) {
    return {
      clipId,
      gridLines: [],
      wdlPoly: '',
      trendPoly: '',
      scalarY: null,
      hasWdl: false,
    };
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

  const wdlPoly = showWdl.value
    ? wdlSeries.value.map((p) => `${mapX(p.x).toFixed(2)},${mapY(p.y).toFixed(2)}`).join(' ')
    : '';

  let trendPoly = '';
  if (showTrend.value && td.mode === 'series' && td.series?.length) {
    const parts = td.series
      .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y))
      .map((p) => `${mapX(p.x).toFixed(2)},${mapY(p.y).toFixed(2)}`);
    trendPoly = parts.join(' ');
  }

  let scalarY = null;
  if (showTrend.value && td.mode === 'scalar' && typeof td.value === 'number') {
    scalarY = mapY(td.value);
  }

  const gridLines = gridYs.map((gv) => ({
    y: Number(mapY(gv).toFixed(2)),
    label: fmtFixed(gv, 2),
  }));

  return {
    clipId,
    gridLines,
    wdlPoly,
    trendPoly,
    scalarY,
    hasWdl: wdlPoly.length > 0,
  };
});

const subtitle = computed(() => {
  const c = curve.value;
  const n = c?.points?.length ?? 0;
  if (!c) return '';
  return `当前机构：${c.book || '—'}｜数据点：${c.point_count ?? n}`;
});

const tooltip = ref({
  visible: false,
  left: 0,
  top: 0,
  lines: [],
});

function dataXFromEvent(e) {
  const svg = svgRef.value;
  if (!svg) return null;
  const rect = svg.getBoundingClientRect();
  const vb = svg.viewBox.baseVal;
  const rel = (e.clientX - rect.left) / rect.width;
  const svgX = vb.x + rel * vb.width;
  const t = (svgX - pad.l) / plotW;
  if (t < 0 || t > 1) return null;
  const vx0 = viewMinX.value;
  const vx1 = viewMaxX.value;
  return vx0 + t * (vx1 - vx0);
}

function nearestWdlIndex(dataX) {
  let best = 0;
  let bestD = Infinity;
  wdlSeries.value.forEach((p, idx) => {
    const d = Math.abs(p.x - dataX);
    if (d < bestD) {
      bestD = d;
      best = idx;
    }
  });
  return best;
}

function trendYForTooltip(dataX, idx) {
  const td = trendDraw.value;
  if (td.mode === 'none') return null;
  if (td.mode === 'scalar') return td.value;
  if (td.mode !== 'series' || !td.series?.length) return null;
  if (td.aligned && td.series.length === wdlSeries.value.length) {
    return td.series[idx]?.y ?? null;
  }
  let best = null;
  let bestD = Infinity;
  td.series.forEach((p) => {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return;
    const d = Math.abs(p.x - dataX);
    if (d < bestD) {
      bestD = d;
      best = p.y;
    }
  });
  return best;
}

const trendBtnLabel = computed(() => {
  const td = trendDraw.value;
  if (td.mode === 'none') return '暂无趋势序列';
  if (td.mode === 'scalar') return '显示趋势指数（当前参考值）';
  return '显示单机构趋势指数';
});

const trendLegendText = computed(() => {
  const td = trendDraw.value;
  if (td.mode === 'scalar') return '单机构趋势（当前参考值）';
  if (td.mode === 'series') return '单机构趋势指数';
  return '暂无趋势序列';
});

function onLayerMouseMove(e) {
  if (isDragging.value) return;
  const wrap = chartWrap.value;
  const svg = svgRef.value;
  if (!wrap || !svg || !wdlSeries.value.length) {
    tooltip.value = { visible: false, left: 0, top: 0, lines: [] };
    return;
  }
  const dataX = dataXFromEvent(e);
  if (dataX == null) {
    tooltip.value = { visible: false, left: 0, top: 0, lines: [] };
    return;
  }
  const idx = nearestWdlIndex(dataX);
  const pt = wdlSeries.value[idx];
  const ty = trendYForTooltip(dataX, idx);
  const book = curve.value?.book || '—';
  const timeLabel =
    typeof pt.raw?.relative_hour === 'number'
      ? `距首条观测（小时）：${fmtFixed(pt.raw.relative_hour, 2)}`
      : `序号：${(pt.i ?? 0) + 1}`;
  const td = trendDraw.value;
  let trendValLine = '趋势指数：暂无趋势序列';
  if (td.mode === 'scalar' && typeof td.value === 'number') {
    trendValLine = `趋势指数：当前参考值 ${fmtFixed(td.value, 2)}`;
  } else if (ty != null && Number.isFinite(ty)) {
    trendValLine = `趋势指数：${fmtFixed(ty, 2)}`;
  } else if (td.mode === 'series') {
    trendValLine = '趋势指数：—';
  }

  const sourceLine =
    td.source === 'SINGLE_BOOK_TREND_SERIES'
      ? '趋势来源：单机构趋势序列（P0.10B）'
      : td.source === 'SINGLE_BOOK_TREND_SCALAR'
        ? '趋势来源：当前参考值（非逐点序列）'
        : '';

  const lines = [timeLabel, `机构：${book}`, `胜平负指数：${fmtFixed(pt.y, 2)}`, trendValLine];
  if (sourceLine) lines.push(sourceLine);
  const br = wrap.getBoundingClientRect();
  tooltip.value = {
    visible: true,
    left: Math.min(e.clientX - br.left + 14, br.width - 200),
    top: Math.min(e.clientY - br.top + 14, br.height - 120),
    lines,
  };
}

function onMouseLeave() {
  if (!isDragging.value) {
    tooltip.value = { visible: false, left: 0, top: 0, lines: [] };
  }
}

function onWheel(e) {
  e.preventDefault();
  const svg = svgRef.value;
  if (!svg || !wdlSeries.value.length) return;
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
  const center = dataX;
  let newMin = center - ((center - viewMinX.value) / span) * newSpan;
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
  if (!svg || !wdlSeries.value.length) return;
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
  if (!wdlSeries.value.length) return;
  isDragging.value = true;
  lastPanClientX.value = e.clientX;
  window.addEventListener('mousemove', onWindowMouseMove);
  window.addEventListener('mouseup', onWindowMouseUp);
  tooltip.value = { visible: false, left: 0, top: 0, lines: [] };
  e.preventDefault();
}

onBeforeUnmount(() => {
  window.removeEventListener('mousemove', onWindowMouseMove);
  window.removeEventListener('mouseup', onWindowMouseUp);
  tooltip.value = { visible: false, left: 0, top: 0, lines: [] };
});
</script>

<template>
  <section class="panel curve-shell">
    <div class="head-row">
      <div>
        <h3>单机构指数走势</h3>
        <p class="sub">{{ subtitle }}</p>
      </div>
      <div class="toolbar">
        <button type="button" class="btn-reset" @click="resetView">重置视图</button>
        <div class="legend">
          <button
            type="button"
            class="leg-btn"
            :class="{ off: !showWdl }"
            @click="showWdl = !showWdl"
          >
            显示胜平负指数
          </button>
          <button
            type="button"
            class="leg-btn leg-trend"
            :class="{ off: !showTrend, 'leg-disabled': trendDraw.mode === 'none' }"
            :disabled="trendDraw.mode === 'none'"
            @click="trendDraw.mode !== 'none' && (showTrend = !showTrend)"
          >
            {{ trendBtnLabel }}
          </button>
        </div>
      </div>
    </div>
    <p class="curve-hint">
      横轴为距该机构「首条胜平负观测点」的累计小时数（relative_hour），与接口下发的趋势点时间轴合并显示；滚轮缩放、左键拖动平移；悬停查看数值。趋势曲线仅连接接口
      <code>single_book_trend_curves</code> / <code>match_trend_curve</code> 中的真实点，不插值、不伪造。
    </p>

    <div
      ref="chartWrap"
      class="curve-box"
      :class="{ 'is-panning': isDragging }"
      @wheel="onWheel"
      @mousemove="onLayerMouseMove"
      @mouseleave="onMouseLeave"
    >
      <template v-if="!detail">
        <div class="inner-hint">暂无数据</div>
      </template>
      <template v-else-if="!curve">
        <div class="inner-hint">当前比赛暂无机构曲线数据</div>
      </template>
      <template v-else-if="!wdlSeries.length">
        <div class="inner-hint">该机构缺少可用的胜平负指数序列</div>
      </template>
      <template v-else>
        <svg
          ref="svgRef"
          :viewBox="`0 0 ${width} ${height}`"
          preserveAspectRatio="none"
          class="chart-svg"
          aria-label="单机构指数走势"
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
            <polyline
              v-if="chartPack.trendPoly && showTrend"
              fill="none"
              stroke="#7c3aed"
              stroke-width="1.5"
              stroke-dasharray="6 4"
              :points="chartPack.trendPoly"
            />
            <line
              v-if="chartPack.scalarY != null && showTrend"
              :x1="pad.l"
              :y1="chartPack.scalarY"
              :x2="width - pad.r"
              :y2="chartPack.scalarY"
              stroke="#7c3aed"
              stroke-width="1.2"
              stroke-dasharray="4 3"
            />
            <polyline
              v-if="chartPack.wdlPoly && showWdl"
              fill="none"
              stroke="#2563eb"
              stroke-width="1.5"
              :points="chartPack.wdlPoly"
            />
          </g>

          <text :x="pad.l" y="18" fill="#374151" font-size="12">胜平负指数（主线）</text>
          <text
            v-if="trendDraw.mode === 'scalar' && showTrend"
            :x="pad.l + 200"
            y="18"
            fill="#6b21a8"
            font-size="11"
          >
            趋势指数（当前参考值）
          </text>
          <text
            v-else-if="trendDraw.mode === 'series' && showTrend"
            :x="pad.l + 200"
            y="18"
            fill="#6b21a8"
            font-size="11"
          >
            {{ trendLegendText }}
          </text>
          <text v-else-if="trendDraw.mode === 'none'" :x="pad.l + 200" y="18" fill="#9ca3af" font-size="11">
            暂无趋势序列
          </text>
        </svg>

        <div
          v-if="tooltip.visible"
          class="tooltip"
          :style="{ left: tooltip.left + 'px', top: tooltip.top + 'px' }"
        >
          <div v-for="(ln, li) in tooltip.lines" :key="li" class="tt-line">{{ ln }}</div>
        </div>
      </template>
    </div>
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
.head-row {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 12px;
  align-items: flex-start;
}
.toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
}
h3 {
  margin: 0 0 4px;
  font-size: 16px;
}
.sub {
  margin: 0;
  font-size: 13px;
  color: #6b7280;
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
}
.leg-btn {
  cursor: pointer;
  border: 1px solid #c7d2fe;
  background: #eef2ff;
  color: #3730a3;
  font-size: 12px;
  font-weight: 600;
  padding: 6px 10px;
  border-radius: 8px;
}
.leg-btn.off {
  opacity: 0.45;
  background: #f3f4f6;
  border-color: #e5e7eb;
  color: #9ca3af;
}
.leg-trend:not(.off):not(.leg-disabled) {
  border-color: #ddd6fe;
  background: #f5f3ff;
  color: #5b21b6;
}
.leg-disabled,
.leg-btn:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}
.curve-hint {
  font-size: 12px;
  color: #6b7280;
  margin: 8px 0 10px;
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
.inner-hint {
  padding: 24px;
  font-size: 13px;
  color: #6b7280;
}
.tooltip {
  position: absolute;
  z-index: 5;
  min-width: 160px;
  max-width: 240px;
  padding: 8px 10px;
  background: rgba(255, 255, 255, 0.97);
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.08);
  font-size: 12px;
  line-height: 1.45;
  color: #1f2937;
  pointer-events: none;
}
.tt-line + .tt-line {
  margin-top: 2px;
}
</style>

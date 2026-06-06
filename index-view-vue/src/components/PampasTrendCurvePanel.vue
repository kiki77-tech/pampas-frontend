<script setup>
import { ref, computed, watch, onBeforeUnmount } from 'vue';
import { fmtFixed } from '../utils/formatters.js';
import {
  resolvePampasTrendDrawing,
  nearestTrendPoint,
  pampasTooltipLines,
  trendIndexObj,
} from '../utils/trendCurve.js';

const props = defineProps({
  detail: { type: Object, default: null },
});

const width = 900;
const height = 280;
const pad = { l: 52, r: 28, t: 36, b: 44 };
const clipId = `pampas-clip-${Math.random().toString(36).slice(2, 9)}`;
const plotW = width - pad.l - pad.r;
const plotH = height - pad.t - pad.b;

const chartWrap = ref(null);
const svgRef = ref(null);
const viewMinX = ref(0);
const viewMaxX = ref(1);
const isDragging = ref(false);
const lastPanClientX = ref(0);

const pampasDraw = computed(() => resolvePampasTrendDrawing(props.detail));

const series = computed(() => {
  const d = pampasDraw.value;
  return d.mode === 'series' && Array.isArray(d.series) ? d.series : [];
});

const metaLine = computed(() => {
  const d = pampasDraw.value;
  const ti = trendIndexObj(props.detail);
  const parts = [];
  if (d.trendSeriesVersion) parts.push(`序列版本：${d.trendSeriesVersion}`);
  if (d.anchorBook) parts.push(`锚定：${d.anchorBook}`);
  if (ti.value != null && Number.isFinite(ti.value)) {
    parts.push(`当前值：${fmtFixed(ti.value, 2)}`);
  }
  return parts.join(' · ');
});

const globalMinX = computed(() => {
  const xs = series.value.map((p) => p.x).filter(Number.isFinite);
  return xs.length ? Math.min(...xs) : 0;
});
const globalMaxX = computed(() => {
  const xs = series.value.map((p) => p.x).filter(Number.isFinite);
  return xs.length ? Math.max(...xs) : 1;
});

function resetView() {
  const lo = globalMinX.value;
  const hi = globalMaxX.value;
  viewMinX.value = lo;
  viewMaxX.value = hi === lo ? lo + 1e-6 : hi;
}

watch(series, () => resetView(), { immediate: true });

function buildYTicks(yMin, yMax) {
  if (!Number.isFinite(yMin) || !Number.isFinite(yMax) || yMax <= yMin) {
    const c = Number(yMin) || 0;
    return [c - 1, c, c + 1];
  }
  const span = yMax - yMin;
  const step = span / 5 || 1;
  const start = Math.floor(yMin / step) * step;
  const ticks = [];
  for (let y = start; y <= yMax + step * 0.001; y += step) {
    if (y >= yMin - 1e-9 && y <= yMax + 1e-9) ticks.push(Number(y.toFixed(8)));
    if (ticks.length > 8) break;
  }
  return ticks.length ? ticks : [yMin, yMax];
}

const chartPack = computed(() => {
  const pts = series.value;
  if (!pts.length) return null;
  const vx0 = viewMinX.value;
  const vx1 = viewMaxX.value;
  const spanX = Math.max(vx1 - vx0, 1e-9);
  const ys = pts.map((p) => p.y);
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
  const poly = pts.map((p) => `${mapX(p.x).toFixed(2)},${mapY(p.y).toFixed(2)}`).join(' ');
  return { clipId, gridLines, poly, yMin, yMax };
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

function onLayerMouseMove(e) {
  if (isDragging.value || !series.value.length) {
    tooltip.value = { visible: false, left: 0, top: 0, lines: [] };
    return;
  }
  const wrap = chartWrap.value;
  const dataX = dataXFromEvent(e);
  if (dataX == null || !wrap) {
    tooltip.value = { visible: false, left: 0, top: 0, lines: [] };
    return;
  }
  const hit = nearestTrendPoint(series.value, dataX);
  if (!hit) {
    tooltip.value = { visible: false, left: 0, top: 0, lines: [] };
    return;
  }
  const xLabel =
    hit.raw?.hours_from_start != null
      ? `距起点（小时）：${fmtFixed(hit.x, 2)}`
      : `距首条观测（小时）：${fmtFixed(hit.x, 2)}`;
  const lines = [xLabel, `Pampas 趋势指数：${fmtFixed(hit.y, 2)}`, ...pampasTooltipLines(hit.raw)];
  const br = wrap.getBoundingClientRect();
  tooltip.value = {
    visible: true,
    left: Math.min(e.clientX - br.left + 14, br.width - 200),
    top: Math.min(e.clientY - br.top + 14, br.height - 120),
    lines,
  };
}

function onMouseLeave() {
  tooltip.value = { visible: false, left: 0, top: 0, lines: [] };
}

function onWheel(e) {
  e.preventDefault();
  if (!series.value.length) return;
  const dataX = dataXFromEvent(e);
  if (dataX == null) return;
  const dataMin = globalMinX.value;
  const dataMax = globalMaxX.value;
  const fullSpan = Math.max(dataMax - dataMin, 1e-9);
  let span = viewMaxX.value - viewMinX.value;
  const factor = e.deltaY > 0 ? 1.1 : 0.9;
  let newSpan = Math.min(Math.max(span * factor, fullSpan * 0.06), fullSpan);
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

function onPanStart(e) {
  if (e.button !== 0 || !series.value.length) return;
  isDragging.value = true;
  lastPanClientX.value = e.clientX;
  window.addEventListener('mousemove', onWindowMouseMove);
  window.addEventListener('mouseup', onWindowMouseUp);
}

function onWindowMouseMove(e) {
  if (!isDragging.value) return;
  const svg = svgRef.value;
  if (!svg) return;
  const rect = svg.getBoundingClientRect();
  const vb = svg.viewBox.baseVal;
  const dxPx = e.clientX - lastPanClientX.value;
  lastPanClientX.value = e.clientX;
  const dataSpan = viewMaxX.value - viewMinX.value;
  const dxData = (-dxPx / rect.width) * vb.width * (dataSpan / plotW);
  const dataMin = globalMinX.value;
  const dataMax = globalMaxX.value;
  let newMin = viewMinX.value + dxData;
  let newMax = viewMaxX.value + dxData;
  if (newMin < dataMin) {
    newMax += dataMin - newMin;
    newMin = dataMin;
  }
  if (newMax > dataMax) {
    newMin -= newMax - dataMax;
    newMax = dataMax;
  }
  viewMinX.value = newMin;
  viewMaxX.value = newMax;
}

function onWindowMouseUp() {
  isDragging.value = false;
  window.removeEventListener('mousemove', onWindowMouseMove);
  window.removeEventListener('mouseup', onWindowMouseUp);
}

onBeforeUnmount(() => {
  window.removeEventListener('mousemove', onWindowMouseMove);
  window.removeEventListener('mouseup', onWindowMouseUp);
});
</script>

<template>
  <section class="panel curve-shell">
    <h3>Pampas 趋势指数</h3>
    <p class="sub">
      多机构 P0.10B 单机构趋势拟合后的比赛级曲线（match_trend_curve）。与上方「单机构指数走势」相互独立。
    </p>
    <p v-if="metaLine" class="meta">{{ metaLine }}</p>

    <template v-if="!detail">
      <p class="curve-hint">暂无数据</p>
    </template>
    <template v-else-if="pampasDraw.mode === 'series' && chartPack">
      <div class="head-row">
        <p class="sub-sm">滚轮缩放 · 左键拖拽平移</p>
        <button type="button" class="btn-reset" @click="resetView">重置视图</button>
      </div>
      <div
        ref="chartWrap"
        class="chart-wrap"
        :class="{ grabbing: isDragging }"
        @wheel.prevent="onWheel"
        @mousedown="onPanStart"
        @mousemove="onLayerMouseMove"
        @mouseleave="onMouseLeave"
      >
        <svg
          ref="svgRef"
          :viewBox="`0 0 ${width} ${height}`"
          class="chart-svg"
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <clipPath :id="chartPack.clipId">
              <rect :x="pad.l" :y="pad.t" :width="plotW" :height="plotH" />
            </clipPath>
          </defs>
          <line
            v-for="(g, gi) in chartPack.gridLines"
            :key="'g' + gi"
            :x1="pad.l"
            :x2="width - pad.r"
            :y1="g.y"
            :y2="g.y"
            stroke="#e5e7eb"
            stroke-width="1"
          />
          <text
            v-for="(g, gi) in chartPack.gridLines"
            :key="'gl' + gi"
            :x="pad.l - 6"
            :y="g.y + 4"
            text-anchor="end"
            fill="#9ca3af"
            font-size="10"
          >
            {{ g.label }}
          </text>
          <g :clip-path="`url(#${chartPack.clipId})`">
            <polyline
              fill="none"
              stroke="#7c3aed"
              stroke-width="2"
              :points="chartPack.poly"
            />
          </g>
          <text :x="pad.l" y="22" fill="#6b21a8" font-size="12" font-weight="600">
            Pampas 趋势指数（拟合）
          </text>
        </svg>
        <div
          v-if="tooltip.visible"
          class="tooltip"
          :style="{ left: tooltip.left + 'px', top: tooltip.top + 'px' }"
        >
          <div v-for="(ln, li) in tooltip.lines" :key="li" class="tt-line">{{ ln }}</div>
        </div>
      </div>
    </template>
    <template v-else>
      <p class="curve-hint ph-main">{{ pampasDraw.hint || '暂无 Pampas 拟合趋势序列' }}</p>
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
  margin: 0 0 6px;
  font-size: 15px;
  font-weight: 700;
  padding-left: 10px;
  border-left: 4px solid #7c3aed;
}
.sub {
  margin: 0 0 8px;
  font-size: 13px;
  color: #6b7280;
  line-height: 1.45;
}
.sub-sm {
  margin: 0;
  font-size: 12px;
  color: #9ca3af;
}
.meta {
  margin: 0 0 10px;
  font-size: 12px;
  color: #5b21b6;
  font-weight: 500;
}
.curve-hint {
  font-size: 14px;
  color: #6b7280;
}
.ph-main {
  padding: 12px;
  background: #faf5ff;
  border-radius: 8px;
  border: 1px dashed #d8b4fe;
}
.head-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}
.btn-reset {
  cursor: pointer;
  font-size: 12px;
  padding: 6px 12px;
  border-radius: 6px;
  border: 1px solid #d8deea;
  background: #fff;
  color: #374151;
}
.chart-wrap {
  position: relative;
  width: 100%;
  cursor: grab;
  user-select: none;
}
.chart-wrap.grabbing {
  cursor: grabbing;
}
.chart-svg {
  width: 100%;
  height: auto;
  display: block;
}
.tooltip {
  position: absolute;
  z-index: 5;
  pointer-events: none;
  background: rgba(17, 24, 39, 0.92);
  color: #fff;
  font-size: 12px;
  padding: 8px 10px;
  border-radius: 6px;
  max-width: 280px;
  line-height: 1.45;
}
.tt-line + .tt-line {
  margin-top: 4px;
}
</style>

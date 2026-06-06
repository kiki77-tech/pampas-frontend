<script setup>
import { computed } from 'vue';
import { fmt } from '../utils/formatters.js';
import { summarizeTrendState } from '../utils/trendStateZh.js';

const props = defineProps({
  section: { type: String, default: 'fusion' },
  detail: { type: Object, default: null },
});

const finalIndex = computed(() => props.detail?.final_index || {});
const trendIndex = computed(() => props.detail?.trend_index || {});
const multi = computed(() => props.detail?.multi_book_index || {});
const flags = computed(() => props.detail?.review_flags || {});

const trendStateDisplay = computed(() => {
  const ts = trendIndex.value.trend_state;
  if (ts == null || ts === '') return '';
  if (typeof ts === 'string') return ts;
  if (typeof ts === 'object') {
    const s = summarizeTrendState(ts);
    return s || '—';
  }
  return String(ts);
});
</script>

<template>
  <section v-if="section === 'fusion'" class="panel">
    <h3 class="section-title">融合与多机构详情（原始字段）</h3>
    <table v-if="detail" class="table">
      <tbody>
        <tr>
          <th>final_index.axis</th>
          <td>{{ fmt(finalIndex.axis) }}</td>
        </tr>
        <tr>
          <th>final_index.side</th>
          <td>{{ finalIndex.side || '' }}</td>
        </tr>
        <tr>
          <th>final_index.strength_bucket</th>
          <td>{{ finalIndex.strength_bucket || '' }}</td>
        </tr>
        <tr>
          <th>final_index.human_label</th>
          <td>{{ finalIndex.human_label || '' }}</td>
        </tr>
        <tr>
          <th>trend_state</th>
          <td>{{ trendStateDisplay }}</td>
        </tr>
        <tr>
          <th>trend_side</th>
          <td>{{ trendIndex.trend_side || '' }}</td>
        </tr>
        <tr>
          <th>stale_risk_bucket</th>
          <td>{{ multi.stale_risk_bucket || '' }}</td>
        </tr>
      </tbody>
    </table>
    <p v-else class="muted">暂无详情</p>
  </section>

  <section v-else class="panel">
    <h3 class="section-title">审阅标志（原始字段）</h3>
    <table v-if="detail" class="table">
      <tbody>
        <tr>
          <th>priority</th>
          <td>{{ flags.priority || '' }}</td>
        </tr>
        <tr>
          <th>reasons</th>
          <td>
            <div v-for="(x, i) in flags.reasons || []" :key="'rs' + i">{{ x }}</div>
          </td>
        </tr>
        <tr>
          <th>warnings</th>
          <td>
            <div v-for="(x, i) in flags.warnings || []" :key="'ws' + i">{{ x }}</div>
          </td>
        </tr>
      </tbody>
    </table>
    <p v-else class="muted">暂无详情</p>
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
.section-title {
  margin: 0 0 12px;
  font-size: 15px;
  font-weight: 700;
  padding-left: 10px;
  border-left: 4px solid #2563eb;
}
.table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}
.table th,
.table td {
  border-bottom: 1px solid #d8deea;
  padding: 8px;
  text-align: left;
  vertical-align: top;
}
.table th {
  color: #6b7280;
  font-weight: 600;
  width: 38%;
}
.muted {
  color: #6b7280;
  font-size: 14px;
  margin: 0;
}
</style>

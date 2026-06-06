<script setup>
import { computed } from 'vue';
import { fmtDateTime } from '../utils/formatters.js';
import {
  reviewPriorityZh,
  staleRiskZh,
  translateReviewToken,
} from '../utils/zhLabels.js';

const props = defineProps({
  detail: { type: Object, default: null },
});

const multi = computed(() => props.detail?.multi_book_index || {});
const flags = computed(() => props.detail?.review_flags || {});
const review = computed(() => props.detail?.review || {});

const dataGeneratedAtText = computed(() => {
  const t = multi.value.data_generated_at ?? review.value.data_generated_at ?? review.value.freshness;
  return fmtDateTime(t) || '—';
});

const reasonsZh = computed(() =>
  (flags.value.reasons || []).map((x) => translateReviewToken(x)).filter(Boolean),
);
const warningsZh = computed(() =>
  (flags.value.warnings || []).map((x) => translateReviewToken(x)).filter(Boolean),
);
</script>

<template>
  <section class="panel">
    <h3 class="section-title">审阅与数据状态</h3>
    <div v-if="!detail" class="muted">暂无比赛详情</div>
    <div v-else class="ops-grid">
      <div class="ops-item">
        <div class="k">审阅等级</div>
        <div class="v">{{ reviewPriorityZh(flags.priority) }}</div>
      </div>
      <div class="ops-item">
        <div class="k">陈旧风险</div>
        <div class="v">{{ staleRiskZh(multi.stale_risk_bucket) }}</div>
      </div>
      <div class="ops-item">
        <div class="k">数据生成时间</div>
        <div class="v">{{ dataGeneratedAtText }}</div>
        <div class="hint">本场 frontend_index_detail.json 最后生成时间；handoff 更新后才会变</div>
      </div>
      <div class="ops-item full">
        <div class="k">审阅原因</div>
        <div class="v">
          <ul v-if="reasonsZh.length" class="ops-list">
            <li v-for="(x, i) in reasonsZh" :key="'r' + i">{{ x }}</li>
          </ul>
          <span v-else>—</span>
        </div>
      </div>
      <div class="ops-item full">
        <div class="k">警告信息</div>
        <div class="v">
          <ul v-if="warningsZh.length" class="ops-list">
            <li v-for="(x, i) in warningsZh" :key="'w' + i">{{ x }}</li>
          </ul>
          <span v-else>—</span>
        </div>
      </div>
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
.section-title {
  margin: 0 0 12px;
  font-size: 15px;
  font-weight: 700;
  padding-left: 10px;
  border-left: 4px solid #2563eb;
}
.muted {
  color: #6b7280;
  font-size: 14px;
}
.ops-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 10px 16px;
}
.ops-item.full {
  grid-column: 1 / -1;
}
.ops-item .k {
  font-size: 12px;
  color: #6b7280;
  font-weight: 600;
}
.ops-item .v {
  font-size: 14px;
  font-weight: 500;
  margin-top: 4px;
  word-break: break-word;
  color: #1f2937;
}
.hint {
  margin-top: 4px;
  font-size: 11px;
  font-weight: 400;
  color: #9ca3af;
  line-height: 1.4;
}
.ops-list {
  margin: 0;
  padding-left: 18px;
  font-size: 13px;
  font-weight: 400;
}
.ops-list li {
  margin: 4px 0;
}
</style>

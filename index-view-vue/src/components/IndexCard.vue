<script setup>
import { computed } from 'vue';

const props = defineProps({
  title: { type: String, required: true },
  valueText: { type: String, default: '' },
  axisTag: { type: String, default: '' },
  /** 第二行标签（如趋势状态摘要） */
  detailTag: { type: String, default: '' },
  reviewLabel: { type: String, default: '—' },
  reviewPriority: { type: [String, Number], default: '' },
});

const reviewClass = computed(() => {
  const p = String(props.reviewPriority || '').toLowerCase();
  if (p === 'p0' || p === 'none') return 'review-p0';
  if (p === 'p1') return 'review-p1';
  if (p === 'p2' || p === 'p3') return 'review-p2';
  return 'review-unknown';
});
</script>

<template>
  <div class="card">
    <div class="title">{{ title }}</div>
    <div class="val">{{ valueText || '—' }}</div>
    <div class="tags">
      <span class="tag axis">{{ axisTag || '—' }}</span>
      <span v-if="detailTag" class="tag state">{{ detailTag }}</span>
      <span class="tag" :class="reviewClass">审阅：{{ reviewLabel }}</span>
    </div>
  </div>
</template>

<style scoped>
.card {
  background: linear-gradient(165deg, #fff 0%, #f8fafc 100%);
  border: 1px solid #d8deea;
  border-radius: 12px;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-height: 0;
}
.title {
  font-size: 13px;
  color: #6b7280;
  font-weight: 600;
}
.val {
  font-size: 22px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: #111827;
  line-height: 1.2;
}
.tags {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
}
.tag {
  font-size: 11px;
  font-weight: 600;
  padding: 3px 8px;
  border-radius: 6px;
  background: #e0e7ff;
  color: #4338ca;
  max-width: 100%;
  line-height: 1.35;
}
.tag.axis {
  background: #dbeafe;
  color: #1d4ed8;
}
.tag.state {
  background: #f0fdf4;
  color: #166534;
  font-weight: 500;
}
.review-p0 {
  background: #ecfdf5;
  color: #047857;
}
.review-unknown {
  background: #f3f4f6;
  color: #6b7280;
}
.review-p1 {
  background: #fef3c7;
  color: #b45309;
}
.review-p2 {
  background: #fee2e2;
  color: #b91c1c;
}
</style>

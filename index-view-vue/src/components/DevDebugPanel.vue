<script setup>
import DetailTable from './DetailTable.vue';
import TrendDebugBlock from './TrendDebugBlock.vue';

defineProps({
  detail: { type: Object, default: null },
  selectedBook: { type: String, default: '' },
});
</script>

<template>
  <details class="dev-wrap">
    <summary class="sum">开发调试信息</summary>
    <p class="hint">以下为接口原始字段，仅供排查问题使用。</p>
    <TrendDebugBlock :detail="detail" :selected-book="selectedBook" />
    <div class="details-grid">
      <DetailTable section="fusion" :detail="detail" />
      <DetailTable section="flags" :detail="detail" />
    </div>
  </details>
</template>

<style scoped>
.dev-wrap {
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  padding: 10px 14px 14px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
}
.sum {
  cursor: pointer;
  font-weight: 700;
  font-size: 14px;
  color: #4b5563;
  user-select: none;
}
.sum::-webkit-details-marker {
  display: none;
}
.hint {
  margin: 8px 0 12px;
  font-size: 12px;
  color: #9ca3af;
}
.details-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
@media (max-width: 900px) {
  .details-grid {
    grid-template-columns: 1fr;
  }
}
</style>

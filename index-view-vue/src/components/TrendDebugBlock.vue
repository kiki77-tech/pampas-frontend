<script setup>

import { computed } from 'vue';

import { getTrendDebugInfo } from '../utils/trendCurve.js';



const SOURCE_ZH = {

  SINGLE_BOOK_TREND_SERIES: '单机构趋势序列（P0.10B）',

  SINGLE_BOOK_TREND_SCALAR: '单机构当前参考值',

  NO_TREND_DATA: '暂无单机构趋势序列',

  PAMPAS_SERIES: 'Pampas 拟合（match_trend_curve）',

  PAMPAS_WAITING: '等待 Pampas 数据',

  PAMPAS_EMPTY: 'Pampas 曲线为空',

};



const props = defineProps({

  detail: { type: Object, default: null },

  selectedBook: { type: String, default: '' },

});



const curve = computed(() => {

  const books = props.detail?.book_curves || [];

  if (!books.length) return null;

  return books.find((b) => b.book === props.selectedBook) || books[0];

});



const info = computed(() => getTrendDebugInfo(props.detail, curve.value, props.selectedBook));

</script>



<template>

  <div v-if="detail" class="trend-debug">

    <h4 class="h">趋势序列（调试）</h4>

    <dl class="dl">

      <dt>trend_series_version</dt>

      <dd>{{ info.trend_series_version }}</dd>

      <dt>pampas_trend_index</dt>

      <dd>{{ info.pampas_trend_index }}</dd>

      <dt>Pampas 就绪</dt>

      <dd>{{ info.pampasReady }}</dd>

      <dt>anchor_book</dt>

      <dd>{{ info.anchor_book }}</dd>

      <dt>单机构图趋势来源</dt>

      <dd>

        {{ info.singleBookTrendSource }}（{{

          SOURCE_ZH[info.singleBookTrendSource] || info.singleBookTrendSource

        }}）

      </dd>

      <dt>单机构趋势点数</dt>

      <dd>{{ info.singleBookTrendPointCount }}</dd>

      <dt>Pampas 独立图来源</dt>

      <dd>

        {{ info.pampasPanelSource }}（{{

          SOURCE_ZH[info.pampasPanelSource] || info.pampasPanelSource

        }}）

      </dd>

      <dt>Pampas 趋势点数</dt>

      <dd>{{ info.pampasTrendPointCount }}</dd>

      <dt>胜平负点数量</dt>

      <dd>{{ info.wdlPointCount }}</dd>

    </dl>

  </div>

</template>



<style scoped>

.trend-debug {

  margin-bottom: 14px;

  padding: 12px;

  background: #f9fafb;

  border: 1px solid #e5e7eb;

  border-radius: 8px;

}

.h {

  margin: 0 0 8px;

  font-size: 13px;

  color: #374151;

}

.dl {

  margin: 0;

  display: grid;

  grid-template-columns: auto 1fr;

  gap: 6px 14px;

  font-size: 12px;

}

dt {

  color: #6b7280;

  font-weight: 600;

}

dd {

  margin: 0;

  color: #111827;

  word-break: break-all;

}

</style>


<script setup>
import MatchSelector from './MatchSelector.vue';
import { computed } from 'vue';
import { formatMatchTitle } from '../utils/matchDisplay.js';

const props = defineProps({
  apiBase: { type: String, required: true },
  health: { type: Object, default: null },
  matches: { type: Array, default: () => [] },
  currentMatchId: { type: String, default: '' },
  currentMatch: { type: Object, default: null },
  selectedBook: { type: String, default: '' },
  books: { type: Array, default: () => [] },
  lastFetchTime: { type: String, default: '' },
});

const emit = defineEmits([
  'update:apiBase',
  'reload',
  'update:currentMatchId',
  'match-change',
  'update:selectedBook',
]);

function onApiInput(e) {
  emit('update:apiBase', e.target.value);
}

function onBookInput(e) {
  emit('update:selectedBook', e.target.value);
}

const currentMatchLabel = computed(() => {
  const m = props.currentMatch;
  if (!m && !props.currentMatchId) return '';
  return formatMatchTitle(
    m?.match_id ?? props.currentMatchId,
    m?.home_team,
    m?.away_team,
  );
});
</script>

<template>
  <header class="app-header">
    <h1>Pampas 指数视图</h1>
    <p class="subtitle">只读展示；不含赛果、不含命中率、不含概率输出。无外部依赖脚本。</p>
    <div class="match-toolbar">
      <div class="toolbar-group">
        <label for="api-base-vue">接口地址</label>
        <input
          id="api-base-vue"
          class="control api-input"
          type="text"
          :value="apiBase"
          autocomplete="off"
          spellcheck="false"
          @input="onApiInput"
        />
      </div>
      <div class="toolbar-group">
        <label class="invis">操作</label>
        <button type="button" class="btn" @click="emit('reload')">重新加载</button>
      </div>
      <MatchSelector
        :matches="matches"
        :model-value="currentMatchId"
        @update:model-value="emit('update:currentMatchId', $event)"
        @change="emit('match-change', $event)"
      />
      <div class="toolbar-group">
        <label for="book-select-vue">机构</label>
        <select
          id="book-select-vue"
          class="control book-select"
          :value="selectedBook"
          :disabled="!books.length"
          @change="onBookInput"
        >
          <option v-for="b in books" :key="b" :value="b">{{ b }}</option>
        </select>
      </div>
      <div class="status-chips" aria-live="polite">
        <span class="chip" :class="health && health.ok ? 'ok' : 'err'">
          {{ health && health.ok ? '接口正常' : '接口异常' }}
        </span>
        <span class="chip muted">比赛数量：{{ health != null ? health.match_count : '—' }}</span>
        <span class="chip muted">上次更新：{{ lastFetchTime || '—' }}</span>
        <span v-if="currentMatchLabel" class="chip muted">当前比赛：{{ currentMatchLabel }}</span>
      </div>
    </div>
  </header>
</template>

<style scoped>
.invis {
  opacity: 0;
  font-size: 11px;
}
.app-header {
  background: #fff;
  border-bottom: 1px solid #d8deea;
  position: sticky;
  top: 0;
  z-index: 10;
  box-shadow: 0 1px 0 rgba(0, 0, 0, 0.04);
}
h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  padding: 14px 20px 0;
}
.subtitle {
  margin: 4px 20px 0;
  font-size: 13px;
  color: #6b7280;
}
.match-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 14px;
  align-items: flex-end;
  padding: 14px 20px 16px;
  border-top: 1px solid #d8deea;
  margin-top: 12px;
}
.toolbar-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.toolbar-group > label {
  font-size: 12px;
  font-weight: 600;
  color: #6b7280;
}
.control {
  padding: 8px 11px;
  border: 1px solid #d8deea;
  border-radius: 8px;
  font-size: 14px;
  background: #fff;
  min-height: 38px;
}
.api-input {
  min-width: 240px;
  width: 320px;
  max-width: 100%;
}
.book-select {
  min-width: 140px;
  max-width: 220px;
}
.btn {
  cursor: pointer;
  background: #2563eb;
  color: #fff;
  border: 1px solid #2563eb;
  border-radius: 8px;
  font-weight: 600;
  padding: 8px 14px;
  min-height: 38px;
}
.status-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin-left: auto;
}
.chip {
  font-size: 12px;
  padding: 6px 10px;
  border-radius: 999px;
  background: #eef2ff;
  color: #3730a3;
  border: 1px solid #c7d2fe;
  white-space: nowrap;
}
.chip.ok {
  background: #ecfdf5;
  color: #047857;
  border-color: #a7f3d0;
}
.chip.err {
  background: #fef2f2;
  color: #b91c1c;
  border-color: #fecaca;
}
.chip.muted {
  background: #f3f4f6;
  color: #6b7280;
  border-color: #d8deea;
}
@media (max-width: 900px) {
  .status-chips {
    margin-left: 0;
    width: 100%;
  }
}
</style>

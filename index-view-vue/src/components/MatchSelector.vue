<script setup>
import { ref, computed, watch, onBeforeUnmount } from 'vue';
import { fmtFixed } from '../utils/formatters.js';
import { formatVsLabel, matchSearchHaystack } from '../utils/matchDisplay.js';

const props = defineProps({
  matches: { type: Array, default: () => [] },
  modelValue: { type: String, default: '' },
});

const emit = defineEmits(['update:modelValue', 'change']);

const filterText = ref('');
const open = ref(false);
const notFoundTip = ref(false);
const rootEl = ref(null);
const inputEl = ref(null);
let tipTimer = null;

const query = computed(() => filterText.value.trim());

const filteredRows = computed(() => {
  if (!props.matches.length) return [];
  if (!query.value) return props.matches;
  const q = query.value.toLowerCase();
  return props.matches.filter((m) => matchSearchHaystack(m).includes(q));
});

/** 输入无匹配时仍展示全部比赛，避免「只剩一场」的错觉 */
const showNoMatchBanner = computed(() => !!query.value && filteredRows.value.length === 0);

const dropdownRows = computed(() => {
  if (showNoMatchBanner.value) return props.matches;
  return filteredRows.value;
});

function finalIndexText(m) {
  const v = m?.final_index_value ?? m?.final_index;
  if (typeof v === 'number' && Number.isFinite(v)) return fmtFixed(v, 2);
  if (v != null && v !== '') return String(v);
  return '—';
}

watch(
  () => props.modelValue,
  (v) => {
    if (document.activeElement !== inputEl.value) {
      filterText.value = v || '';
    }
    notFoundTip.value = false;
  },
  { immediate: true },
);

function onDocClick(e) {
  if (!open.value) return;
  if (!rootEl.value?.contains(e.target)) open.value = false;
}

watch(open, (v) => {
  if (v) document.addEventListener('click', onDocClick);
  else document.removeEventListener('click', onDocClick);
});

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocClick);
  if (tipTimer) clearTimeout(tipTimer);
});

function selectMatch(m) {
  const id = String(m.match_id ?? '');
  if (!id) return;
  notFoundTip.value = false;
  filterText.value = id;
  open.value = false;
  emit('update:modelValue', id);
  emit('change', id);
}

function idExists(id) {
  return props.matches.some((m) => String(m.match_id ?? '') === id);
}

function submit() {
  const q = filterText.value.trim();
  if (!q) return;
  if (idExists(q)) {
    const m = props.matches.find((x) => String(x.match_id ?? '') === q);
    if (m) selectMatch(m);
    return;
  }
  notFoundTip.value = true;
  if (tipTimer) clearTimeout(tipTimer);
  tipTimer = setTimeout(() => {
    notFoundTip.value = false;
    tipTimer = null;
  }, 2200);
}

function onKeydown(e) {
  if (e.key === 'Enter') {
    e.preventDefault();
    submit();
  } else if (e.key === 'Escape') {
    open.value = false;
  }
}
</script>

<template>
  <div ref="rootEl" class="match-combo toolbar-group">
    <label for="match-combo-input">比赛</label>
    <div class="combo-wrap">
      <input
        id="match-combo-input"
        ref="inputEl"
        v-model="filterText"
        type="text"
        class="control combo-input"
        placeholder="输入比赛编号或队名"
        autocomplete="off"
        spellcheck="false"
        :disabled="!matches.length"
        @focus="open = true"
        @input="open = true"
        @keydown="onKeydown"
      />
      <div v-if="open && matches.length" class="dropdown">
        <div v-if="showNoMatchBanner" class="banner">未找到该比赛</div>
        <div class="dd-scroll">
        <button
          v-for="m in dropdownRows"
          :key="String(m.match_id)"
          type="button"
          class="dd-item"
          :class="{ active: String(m.match_id) === modelValue }"
          @mousedown.prevent="selectMatch(m)"
        >
          <div class="dd-line"><span class="lbl">比赛编号</span>{{ m.match_id }}</div>
          <div class="dd-line">
            <span class="lbl">对阵</span>{{ formatVsLabel(m.home_team, m.away_team) || '—' }}
          </div>
          <div class="dd-line">
            <span class="lbl">列表状态</span>{{ m.status || '—' }}
            <span v-if="finalIndexText(m) !== '—'" class="muted-inline"> · 指数 {{ finalIndexText(m) }}</span>
          </div>
        </button>
          <div v-if="!dropdownRows.length" class="dd-empty">暂无比赛数据</div>
        </div>
      </div>
    </div>
    <transition name="fade">
      <div v-if="notFoundTip" class="tip">未找到该比赛</div>
    </transition>
  </div>
</template>

<style scoped>
.match-combo.toolbar-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  position: relative;
  flex: 1 1 260px;
  max-width: 400px;
}
label {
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
  width: 100%;
}
.combo-wrap {
  position: relative;
}
.dropdown {
  position: absolute;
  z-index: 30;
  left: 0;
  right: 0;
  top: calc(100% + 4px);
  background: #fff;
  border: 1px solid #d8deea;
  border-radius: 8px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.1);
  overflow: hidden;
}
.banner {
  padding: 8px 12px;
  font-size: 12px;
  font-weight: 600;
  color: #b45309;
  background: #fffbeb;
  border-bottom: 1px solid #fde68a;
}
.dd-scroll {
  max-height: 320px;
  overflow-y: auto;
}
.dd-item {
  display: block;
  width: 100%;
  text-align: left;
  padding: 10px 12px;
  border: none;
  border-bottom: 1px solid #f3f4f6;
  background: #fff;
  cursor: pointer;
  font-size: 13px;
  color: #1f2937;
}
.dd-item:last-child {
  border-bottom: none;
}
.dd-item:hover,
.dd-item.active {
  background: #eef4ff;
}
.dd-line {
  line-height: 1.45;
}
.dd-line + .dd-line {
  margin-top: 2px;
}
.lbl {
  display: inline-block;
  min-width: 4.5em;
  margin-right: 6px;
  color: #9ca3af;
  font-size: 12px;
}
.dd-empty {
  padding: 12px;
  font-size: 13px;
  color: #9ca3af;
}
.muted-inline {
  color: #9ca3af;
  font-weight: 400;
}
.tip {
  font-size: 12px;
  color: #b45309;
  margin-top: 4px;
}
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>

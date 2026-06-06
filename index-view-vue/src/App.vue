<script setup>
import { ref, computed, watch, onMounted } from 'vue';
import AppHeader from './components/AppHeader.vue';
import IndexCard from './components/IndexCard.vue';
import MatchInfoPanel from './components/MatchInfoPanel.vue';
import ReviewStatusPanel from './components/ReviewStatusPanel.vue';
import FieldSafetyPanel from './components/FieldSafetyPanel.vue';
import SingleBookCurvePanel from './components/SingleBookCurvePanel.vue';
import MultiBookCurvePanel from './components/MultiBookCurvePanel.vue';
import PampasTrendCurvePanel from './components/PampasTrendCurvePanel.vue';
import DevDebugPanel from './components/DevDebugPanel.vue';
import ErrorPanel from './components/ErrorPanel.vue';
import {
  API_BASE_DEFAULT,
  fetchHealth,
  fetchMatches,
  fetchMatchDetail,
} from './api/indexViewApi.js';
import { enrichHealth } from './api/detailAdapter.js';
import { mergeMatchDisplay } from './utils/matchDisplay.js';
import { recomputeBannedFieldPaths } from './utils/fieldSafety.js';
import { fmt } from './utils/formatters.js';
import { reviewLevelLabel } from './utils/reviewZh.js';
import { fusionZoneTag, multiZoneTag } from './utils/cardLabels.js';
import { trendDirectionZh, trendStateSummaryZh } from './utils/zhLabels.js';
import { isPampasTrendReady } from './utils/trendCurve.js';

const apiBase = ref(API_BASE_DEFAULT);
const health = ref(null);
const matches = ref([]);
const currentMatchId = ref('');
const detail = ref(null);
const selectedBook = ref('');
const lastFetchTime = ref('');
const error = ref('');
const bannedPaths = ref([]);

const bookOptions = computed(() => (detail.value?.book_curves || []).map((b) => b.book || '').filter(Boolean));

const matchObj = computed(() => {
  const listItem = matches.value.find((m) => String(m.match_id) === String(currentMatchId.value));
  return mergeMatchDisplay(detail.value?.match, listItem, currentMatchId.value);
});
const fusedIndex = computed(() => detail.value?.fused_index || {});
const trendIndex = computed(() => {
  const ti = detail.value?.trend_index || {};
  const pt = detail.value?.pampas_trend;
  if (pt?.ready && pt.value != null) {
    return { ...ti, value: pt.value };
  }
  return ti;
});
const multi = computed(() => detail.value?.multi_book_index || {});
const reviewFlags = computed(() => detail.value?.review_flags || {});

const reviewZh = computed(() => reviewLevelLabel(reviewFlags.value.priority));

const trendCardDetailTag = computed(() => {
  if (isPampasTrendReady(detail.value)) return 'Pampas 拟合 v0.1';
  const ver = detail.value?.trend_series_version ?? detail.value?.trend_index?.trend_series_version;
  if (ver && ver !== '—') return String(ver);
  return trendStateSummaryZh(trendIndex.value.trend_state);
});

function updateBannedPaths() {
  bannedPaths.value = recomputeBannedFieldPaths({
    health: health.value,
    matches: matches.value,
    detail: detail.value,
  });
}

async function loadMatchDetail(matchId) {
  try {
    error.value = '';
    currentMatchId.value = String(matchId);
    const { detail: d, lastFetch } = await fetchMatchDetail(apiBase.value, matchId);
    lastFetchTime.value = lastFetch;
    detail.value = d;
    const i = matches.value.findIndex((m) => String(m.match_id) === String(matchId));
    if (i >= 0 && d?.match) {
      matches.value[i] = { ...matches.value[i], ...mergeMatchDisplay(d.match, matches.value[i], matchId) };
    }
    const books = d?.book_curves || [];
    const ids = books.map((b) => b.book);
    const preferred = d?.selected_book_default;
    if (preferred && ids.includes(preferred)) {
      selectedBook.value = preferred;
    } else if (!ids.includes(selectedBook.value)) {
      selectedBook.value = books[0]?.book || '';
    }
    updateBannedPaths();
  } catch (e) {
    error.value = String(e);
  }
}

async function loadAll() {
  try {
    error.value = '';
    const base = apiBase.value.trim() || API_BASE_DEFAULT;
    apiBase.value = base;

    const { health: h, lastFetch: t1 } = await fetchHealth(base);
    health.value = h;
    lastFetchTime.value = t1;

    const { matches: m, lastFetch: t2 } = await fetchMatches(base);
    matches.value = m;
    health.value = enrichHealth(health.value, m.length);
    lastFetchTime.value = t2;

    detail.value = null;
    updateBannedPaths();

    if (matches.value.length > 0) {
      const first = String(matches.value[0].match_id);
      currentMatchId.value = first;
      await loadMatchDetail(first);
    } else {
      currentMatchId.value = '';
      selectedBook.value = '';
      updateBannedPaths();
    }
  } catch (e) {
    error.value = String(e);
    health.value = null;
    matches.value = [];
    detail.value = null;
    currentMatchId.value = '';
    selectedBook.value = '';
    updateBannedPaths();
  }
}

function onMatchChange(id) {
  loadMatchDetail(id);
}

watch(bookOptions, (opts) => {
  if (opts.length && !opts.includes(selectedBook.value)) {
    selectedBook.value = opts[0];
  }
});

onMounted(() => {
  loadAll();
});
</script>

<template>
  <div class="app-root">
    <div class="top-banner">Pampas 前端 · 指数视图（Vue）。旧版单页仍位于 index-view 目录。</div>

    <AppHeader
      v-model:api-base="apiBase"
      v-model:current-match-id="currentMatchId"
      :current-match="matchObj"
      v-model:selected-book="selectedBook"
      :health="health"
      :matches="matches"
      :books="bookOptions"
      :last-fetch-time="lastFetchTime"
      @reload="loadAll"
      @match-change="onMatchChange"
    />

    <main class="layout">
      <section>
        <h2 class="section-title">核心指数</h2>
        <div class="card-grid">
          <IndexCard
            title="最终融合指数"
            :value-text="fmt(fusedIndex.value)"
            :axis-tag="fusionZoneTag(fusedIndex)"
            :review-label="reviewZh"
            :review-priority="reviewFlags.priority"
          />
          <IndexCard
            title="趋势指数"
            :value-text="fmt(trendIndex.value)"
            :axis-tag="trendDirectionZh(trendIndex)"
            :detail-tag="trendCardDetailTag"
            :review-label="reviewZh"
            :review-priority="reviewFlags.priority"
          />
          <IndexCard
            title="多机构胜平负指数"
            :value-text="fmt(multi.value)"
            :axis-tag="multiZoneTag(multi)"
            :review-label="reviewZh"
            :review-priority="reviewFlags.priority"
          />
        </div>
      </section>

      <MatchInfoPanel :match="matchObj" />
      <ReviewStatusPanel :detail="detail" />
      <FieldSafetyPanel :paths="bannedPaths" />

      <SingleBookCurvePanel :detail="detail" :selected-book="selectedBook" />
      <PampasTrendCurvePanel :detail="detail" />
      <MultiBookCurvePanel :detail="detail" />

      <DevDebugPanel :detail="detail" :selected-book="selectedBook" />

      <ErrorPanel v-if="error" :message="error" />
    </main>
  </div>
</template>

<style scoped>
.top-banner {
  padding: 10px 20px;
  background: #111827;
  color: #fff;
  font-weight: 600;
  font-size: 13px;
  word-break: break-all;
}
.layout {
  max-width: 1180px;
  margin: 0 auto;
  padding: 16px 18px 32px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.section-title {
  margin: 0 0 10px;
  font-size: 15px;
  font-weight: 700;
  padding-left: 10px;
  border-left: 4px solid #2563eb;
}
.card-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}
@media (max-width: 900px) {
  .card-grid {
    grid-template-columns: 1fr;
  }
}
</style>

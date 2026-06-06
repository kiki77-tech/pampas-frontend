<script setup>

import { computed } from 'vue';

import { formatVsLabel } from '../utils/matchDisplay.js';



const props = defineProps({

  match: { type: Object, default: () => ({}) },

});



const vsLabel = computed(() => formatVsLabel(props.match.home_team, props.match.away_team));



const hasTeams = computed(() => !!(props.match.home_team || props.match.away_team));

</script>



<template>

  <section class="panel">

    <h3 class="section-title">当前比赛信息</h3>

    <p v-if="hasTeams" class="match-headline">{{ vsLabel }}</p>

    <table class="table">

      <tbody>

        <tr>

          <th>比赛编号</th>

          <td>{{ match.match_id || '—' }}</td>

          <th>主队</th>

          <td>{{ match.home_team || '—' }}</td>

        </tr>

        <tr>

          <th>客队</th>

          <td>{{ match.away_team || '—' }}</td>

          <th>开赛时间</th>

          <td>{{ match.kickoff_time || '—' }}</td>

        </tr>

      </tbody>

    </table>

    <p v-if="!hasTeams" class="hint">主客队名称待后端接口提供（match_meta.home / away 或列表 home / away）。</p>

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

.match-headline {

  margin: 0 0 12px;

  font-size: 17px;

  font-weight: 700;

  color: #111827;

}

.hint {

  margin: 10px 0 0;

  font-size: 12px;

  color: #9ca3af;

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

</style>


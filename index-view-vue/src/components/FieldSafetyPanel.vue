<script setup>
import { computed } from 'vue';

const props = defineProps({
  paths: { type: Array, default: () => [] },
});

const hit = computed(() => props.paths.length > 0);
</script>

<template>
  <section class="panel field-safety-panel" :class="hit ? 'hit' : 'clean'">
    <div class="field-safety-head">字段安全检查</div>
    <div class="field-safety-msg" :class="hit ? 'bad' : 'good'">
      <template v-if="hit">
        字段安全检查异常<br />
        发现禁止字段（仅 JSON 键名）：<span class="mono">p_home / p_draw / p_away / probability / implied_probability</span>
      </template>
      <template v-else>
        字段安全检查通过<br />
        未发现禁止字段：p_home / p_draw / p_away / probability / implied_probability
      </template>
    </div>
    <pre v-if="hit" class="field-safety-paths">{{ paths.join('\n') }}</pre>
  </section>
</template>

<style scoped>
.panel {
  background: #fff;
  border: 1px solid #d8deea;
  border-radius: 12px;
  padding: 16px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
  border-left: 4px solid #94a3b8;
}
.field-safety-panel.clean {
  border-left-color: #0f9d58;
}
.field-safety-panel.hit {
  border-left-color: #d93025;
}
.field-safety-head {
  font-size: 14px;
  font-weight: 700;
  margin-bottom: 8px;
  color: #374151;
}
.field-safety-msg {
  font-size: 13px;
  line-height: 1.55;
}
.field-safety-msg.good {
  color: #0f9d58;
  font-weight: 600;
}
.field-safety-msg.bad {
  color: #d93025;
  font-weight: 600;
}
.mono {
  font-family: ui-monospace, Consolas, monospace;
  font-size: 12px;
}
.field-safety-paths {
  margin-top: 8px;
  font-family: ui-monospace, Consolas, monospace;
  font-size: 12px;
  white-space: pre-wrap;
  color: #b91c1c;
  background: #fef2f2;
  border-radius: 8px;
  padding: 10px;
  border: 1px solid #fecaca;
}
</style>

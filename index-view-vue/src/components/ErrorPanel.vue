<script setup>
defineProps({
  message: { type: String, required: true },
});
</script>

<template>
  <section class="panel error-panel">
    <h3>接口错误</h3>
    <div class="error-body">{{ message }}</div>
  </section>
</template>

<style scoped>
.panel {
  background: #fffafa;
  border: 1px solid #fecaca;
  border-radius: 12px;
  padding: 16px;
}
h3 {
  margin: 0 0 8px;
  color: #b91c1c;
  font-size: 14px;
}
.error-body {
  font-size: 13px;
  color: #991b1b;
  white-space: pre-wrap;
}
</style>

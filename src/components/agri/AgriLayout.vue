<template>
  <div class="agri-app">
    <header class="ag-topbar">
      <span class="ag-crumb">农业数据服务 / <b>{{ title }}</b></span>
      <span class="ag-pill ok">● 只读数据</span>
    </header>
    <div class="ag-view">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{ title: string }>()
</script>

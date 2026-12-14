<template>
  <div v-if="trial" class="ag-notice ag-context-bar">
    <span class="ag-notice-ico">🔗</span>
    <div>
      当前查看 <b>{{ trial.name }}</b> 的关联数据<template v-if="extra"> · {{ extra }}</template>
    </div>
    <span class="ag-spacer"></span>
    <button class="ag-btn sm" @click="backToWorkspace">返回工作台</button>
    <button class="ag-btn sm" @click="onClear">清除关联</button>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useAgriContext, type AgriContextTrial } from '../../composables/useAgriContext'

const props = defineProps<{ trial: AgriContextTrial | null; extra?: string }>()
const emit = defineEmits<{ clear: [] }>()

const router = useRouter()
const { clearContextTrial } = useAgriContext()

function backToWorkspace() {
  if (props.trial) router.push(`/agri/trials/${props.trial.id}`)
}

function onClear() {
  clearContextTrial()
  emit('clear')
}
</script>

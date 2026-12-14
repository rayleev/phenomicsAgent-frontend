import { computed, ref } from 'vue'

/** 从试验工作台进入关联数据页时携带的试验上下文。 */
export interface AgriContextTrial {
  id: string
  name: string
  crop: string
  cropCn: string
  location: string
  lat: number
  lon: number
  start: string
  end: string
}

const contextTrial = ref<AgriContextTrial | null>(null)

const contextTrialId = computed(() => contextTrial.value?.id ?? null)

function setContextTrial(trial: AgriContextTrial | null) {
  contextTrial.value = trial
}

function clearContextTrial() {
  contextTrial.value = null
}

export function useAgriContext() {
  return { contextTrial, contextTrialId, setContextTrial, clearContextTrial }
}

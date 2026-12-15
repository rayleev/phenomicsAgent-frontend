/**
 * 农业科研数据服务配置。
 * 网关地址通过 VITE_AGRI_API_BASE 注入；未配置时使用内网只读网关默认地址。
 */
export const AGRI_API_BASE = (
  (import.meta.env.VITE_AGRI_API_BASE as string | undefined) || 'http://10.33.105.152:8080'
).replace(/\/+$/, '')

/**
 * Agent助手可用的只读数据工具，需与后端 services.yaml 中的工具名一致。
 * 后端按 enabled_services 过滤注册的工具，名称不匹配会被忽略。
 */
export const AGRI_AGENT_SERVICES = [
  'get_trials',
  'get_trial_detail',
  'get_studies',
  'list_plots',
  'get_observations',
  'get_soil_at_plots',
  'get_weather_stations',
  'get_weather_daily',
  'get_stac_items',
]

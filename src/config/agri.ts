/**
 * 农业科研数据服务配置。
 * 网关地址通过 VITE_AGRI_API_BASE 注入；未配置时使用内网只读网关默认地址。
 */
export const AGRI_API_BASE = (
  (import.meta.env.VITE_AGRI_API_BASE as string | undefined) || 'http://10.33.105.152:8080'
).replace(/\/+$/, '')

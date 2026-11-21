// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2
export type OccupancyStatus = 'suspected' | 'review' | 'clear' | 'undetermined'

export const OCCUPANCY_STATUSES: OccupancyStatus[] = [
  'suspected',
  'review',
  'clear',
  'undetermined',
]

export const OCCUPANCY_LABELS: Record<OccupancyStatus, string> = {
  suspected: '疑似占用',
  review: '需人工复核',
  clear: '未占用',
  undetermined: '未判定',
}

export type BackendState = 'checking' | 'online' | 'model-missing' | 'offline'

export const BACKEND_STATUS_TEXT: Record<BackendState, string> = {
  checking: '正在检查服务…',
  online: '检测服务在线',
  'model-missing': '模型未加载',
  offline: '离线，可用预设示例',
}

export function backendStatusText(state: BackendState): string {
  return BACKEND_STATUS_TEXT[state]
}

export function backendStateFromHealth(body: unknown): BackendState {
  if (typeof body !== 'object' || body === null) {
    return 'offline'
  }
  const record = body as Record<string, unknown>
  if (record.status !== 'ok') {
    return 'offline'
  }
  return record.model_loaded === true ? 'online' : 'model-missing'
}

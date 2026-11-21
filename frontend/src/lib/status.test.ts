// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2
import { describe, expect, it } from 'vitest'

import { backendStateFromHealth, backendStatusText, OCCUPANCY_LABELS } from './status'

describe('backend status', () => {
  it('maps health responses to navigation states', () => {
    expect(backendStateFromHealth({ status: 'ok', model_loaded: true })).toBe('online')
    expect(backendStateFromHealth({ status: 'ok', model_loaded: false })).toBe('model-missing')
    expect(backendStateFromHealth({ status: 'error' })).toBe('offline')
    expect(backendStateFromHealth(null)).toBe('offline')
  })

  it('uses the four agreed status labels', () => {
    expect(backendStatusText('online')).toBe('检测服务在线')
    expect(backendStatusText('offline')).toBe('离线，可用预设示例')
    expect(backendStatusText('model-missing')).toBe('模型未加载')
    expect(OCCUPANCY_LABELS).toEqual({
      suspected: '疑似占用',
      review: '需人工复核',
      clear: '未占用',
      undetermined: '未判定',
    })
  })
})

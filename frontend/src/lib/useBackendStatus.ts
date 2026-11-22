// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2；修改：R4A-fix1 2026-11-22
import { useEffect, useState } from 'react'

import { backendStateFromHealth, type BackendState } from './status'

const POLL_INTERVAL_MS = 30_000
const REQUEST_TIMEOUT_MS = 5_000

/**
 * 只有确实需要检测服务时才轮询。预设示例和还没上传图片的检测页
 * 会传 enabled=false，连 /api/health 也不发；上传模式仍正常监测。
 */
export function useBackendStatus(enabled = true): BackendState {
  const [state, setState] = useState<BackendState>('checking')

  useEffect(() => {
    if (!enabled) {
      return
    }
    let cancelled = false
    let controller: AbortController | null = null

    const check = async () => {
      controller?.abort()
      controller = new AbortController()
      const timeout = window.setTimeout(() => controller?.abort(), REQUEST_TIMEOUT_MS)
      try {
        const response = await fetch('/api/health', {
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        })
        if (!response.ok) {
          throw new Error(`health ${response.status}`)
        }
        const body: unknown = await response.json()
        if (!cancelled) {
          setState(backendStateFromHealth(body))
        }
      } catch {
        if (!cancelled) {
          setState('offline')
        }
      } finally {
        window.clearTimeout(timeout)
      }
    }

    void check()
    const timer = window.setInterval(() => void check(), POLL_INTERVAL_MS)
    return () => {
      cancelled = true
      controller?.abort()
      window.clearInterval(timer)
    }
  }, [enabled])

  return state
}

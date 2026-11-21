// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2
import { useEffect, useState } from 'react'

import { backendStateFromHealth, type BackendState } from './status'

const POLL_INTERVAL_MS = 30_000
const REQUEST_TIMEOUT_MS = 5_000

export function useBackendStatus(): BackendState {
  const [state, setState] = useState<BackendState>('checking')

  useEffect(() => {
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
  }, [])

  return state
}

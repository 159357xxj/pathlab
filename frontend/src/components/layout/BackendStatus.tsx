// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2
import { cn } from '../../lib/cn'
import { backendStatusText } from '../../lib/status'
import { useBackendStatus } from '../../lib/useBackendStatus'

const DOT_CLASSES = {
  checking: 'bg-muted animate-pulse',
  online: 'bg-clear',
  'model-missing': 'bg-brand',
  offline: 'bg-muted',
} as const

export function BackendStatus() {
  const state = useBackendStatus()
  return (
    <span
      className="inline-flex items-center gap-2 text-sm text-secondary"
      aria-live="polite"
      title={backendStatusText(state)}
    >
      <span className={cn('size-2.5 rounded-pill', DOT_CLASSES[state])} aria-hidden="true" />
      <span className="whitespace-nowrap">{backendStatusText(state)}</span>
    </span>
  )
}

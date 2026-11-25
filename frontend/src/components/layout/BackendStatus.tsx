// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2；修改：R4A-fix1 2026-11-22；修改：R5B 2026-11-25；修改：R6A 2026-11-26
import { useLocation } from 'react-router'

import { cn } from '../../lib/cn'
import { backendStatusText } from '../../lib/status'
import { useBackendStatus } from '../../lib/useBackendStatus'
import { useCaseStore } from '../../store/caseStore'

const DOT_CLASSES = {
  checking: 'bg-muted animate-pulse',
  online: 'bg-clear',
  'model-missing': 'bg-brand',
  offline: 'bg-muted',
} as const

export function BackendStatus() {
  const { pathname } = useLocation()
  const sampleLoaded = useCaseStore((state) => state.sample !== null)
  const hasUpload = useCaseStore((state) => state.imageFile !== null)
  // 预设示例、练习页和教学页完全离线；检测页在还没上传图片时也不需要探测服务。
  // 上传后立即恢复健康轮询，保留真实检测模式的状态灯。教学页即使使用上传图片，
  // 也只读取已有的检测结果，不需要检测服务。
  const offlineOnlyPage =
    pathname === '/detect' || pathname === '/practice' || pathname === '/learn'
  const monitoring =
    pathname !== '/learn' &&
    !sampleLoaded &&
    (!offlineOnlyPage || hasUpload)
  const state = useBackendStatus(monitoring)
  const label = monitoring
    ? backendStatusText(state)
    : sampleLoaded
      ? '示例模式 · 离线可用'
      : pathname === '/practice'
        ? '练习只使用预设示例'
        : pathname === '/learn'
          ? '教学页 · 本页不需要检测服务'
          : '上传图片后检查服务'

  return (
    <span
      className="inline-flex items-center gap-2 text-sm text-secondary"
      aria-live="polite"
      title={label}
      data-testid="backend-status"
      data-monitoring={monitoring ? 'true' : 'false'}
    >
      <span
        className={cn(
          'size-2.5 rounded-pill',
          monitoring ? DOT_CLASSES[state] : 'bg-brand',
        )}
        aria-hidden="true"
      />
      <span className="whitespace-nowrap">{label}</span>
    </span>
  )
}
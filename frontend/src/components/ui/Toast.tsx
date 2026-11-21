// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2；修改：R2-fix1 2026-11-21
import { CircleCheck, Info, TriangleExclamationPoint, X } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useEffect } from 'react'

import { cn } from '../../lib/cn'

export type ToastTone = 'info' | 'success' | 'error'

const TONE_STYLES: Record<ToastTone, { className: string; icon: LucideIcon }> = {
  info: { className: 'border-info/20 bg-info-soft text-info-ink', icon: Info },
  success: { className: 'border-clear/20 bg-clear-soft text-clear-ink', icon: CircleCheck },
  error: {
    className: 'border-suspected/20 bg-suspected-soft text-suspected-ink',
    icon: TriangleExclamationPoint,
  },
}

export interface ToastProps {
  tone?: ToastTone
  title: string
  children?: ReactNode
  onClose: () => void
  duration?: number | null
  className?: string
}

export function Toast({
  tone = 'info',
  title,
  children,
  onClose,
  duration,
  className,
}: ToastProps) {
  const autoDismiss = duration === undefined ? (tone === 'error' ? null : 3000) : duration

  useEffect(() => {
    if (autoDismiss === null) {
      return
    }
    const timer = window.setTimeout(onClose, autoDismiss)
    return () => window.clearTimeout(timer)
  }, [autoDismiss, onClose])

  const meta = TONE_STYLES[tone]
  const Icon = meta.icon
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'fixed right-4 top-20 z-50 flex w-80 max-w-[calc(100vw-2rem)] items-start gap-3 rounded-card border bg-surface p-4 shadow-pop',
        meta.className,
        className,
      )}
    >
      <Icon className="mt-1 size-5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{title}</p>
        {children && <div className="mt-1 text-sm text-secondary">{children}</div>}
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="关闭提示"
        className="rounded-control p-1 text-secondary transition-colors hover:bg-surface-hover hover:text-primary"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </div>
  )
}

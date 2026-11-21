// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2
import { CircleCheck, CircleQuestionMark, CircleX, Eye, TriangleExclamationPoint } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

import { cn } from '../../lib/cn'
import { OCCUPANCY_LABELS, type OccupancyStatus } from '../../lib/status'

interface StatusStyle {
  icon: LucideIcon
  className: string
}

const STATUS_STYLES: Record<OccupancyStatus, StatusStyle> = {
  suspected: { icon: TriangleExclamationPoint, className: 'bg-suspected-soft text-suspected' },
  review: { icon: Eye, className: 'bg-review-soft text-review' },
  clear: { icon: CircleCheck, className: 'bg-clear-soft text-clear' },
  undetermined: { icon: CircleQuestionMark, className: 'bg-undetermined-soft text-undetermined' },
}

export function StatusBadge({
  status,
  className,
}: {
  status: OccupancyStatus
  className?: string
}) {
  const meta = STATUS_STYLES[status]
  const Icon = meta.icon
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-pill px-3 py-1 text-sm font-medium',
        meta.className,
        className,
      )}
    >
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      {OCCUPANCY_LABELS[status]}
    </span>
  )
}

export function ResultBadge({
  correct,
  className,
}: {
  correct: boolean
  className?: string
}) {
  const Icon = correct ? CircleCheck : CircleX
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-pill px-3 py-1 text-sm font-medium',
        correct ? 'bg-clear-soft text-clear' : 'bg-suspected-soft text-suspected',
        className,
      )}
    >
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      {correct ? '正确' : '错误'}
    </span>
  )
}

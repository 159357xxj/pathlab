// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2；修改：R2-fix1 2026-11-21
import { CircleCheck, CircleQuestionMark, CircleX, Eye, TriangleExclamationPoint } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

import { cn } from '../../lib/cn'
import { OCCUPANCY_LABELS, type OccupancyStatus } from '../../lib/status'

interface StatusStyle {
  icon: LucideIcon
  className: string
}

const STATUS_STYLES: Record<OccupancyStatus, StatusStyle> = {
  suspected: { icon: TriangleExclamationPoint, className: 'bg-suspected-soft text-suspected-ink' },
  review: { icon: Eye, className: 'bg-review-soft text-review-ink' },
  clear: { icon: CircleCheck, className: 'bg-clear-soft text-clear-ink' },
  undetermined: {
    icon: CircleQuestionMark,
    className: 'bg-undetermined-soft text-undetermined-ink',
  },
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
      data-testid="status-badge"
      data-status={status}
      className={cn(
        'inline-flex items-center gap-2 rounded-pill px-3 py-1 text-sm font-medium',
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
      data-testid="result-badge"
      data-correct={correct ? 'true' : 'false'}
      className={cn(
        'inline-flex items-center gap-2 rounded-pill px-3 py-1 text-sm font-medium',
        correct ? 'bg-clear-soft text-clear-ink' : 'bg-suspected-soft text-suspected-ink',
        className,
      )}
    >
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      {correct ? '正确' : '错误'}
    </span>
  )
}

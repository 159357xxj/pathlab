// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2；修改：R2-fix1 2026-11-21
import { CircleQuestionMark } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { cn } from '../../lib/cn'

export interface EmptyStateProps {
  icon?: LucideIcon
  title: string
  description: string
  action?: ReactNode
  className?: string
}

export function EmptyState({
  icon: Icon = CircleQuestionMark,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center px-6 py-12 text-center', className)}>
      <span className="flex size-14 items-center justify-center rounded-pill bg-panel text-secondary">
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <p className="mt-4 text-lg font-semibold text-primary">{title}</p>
      <p className="mt-1 max-w-md text-sm leading-relaxed text-secondary">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}

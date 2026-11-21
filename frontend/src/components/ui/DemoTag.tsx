// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2
import { Info } from 'lucide-react'

import { cn } from '../../lib/cn'

export function DemoTag({
  text = '教学示意',
  className,
}: {
  text?: string
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-pill bg-info-soft px-2.5 py-1 text-sm font-medium text-info',
        className,
      )}
    >
      <Info className="size-3.5" aria-hidden="true" />
      {text}
    </span>
  )
}

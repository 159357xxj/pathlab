// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-26，R6A
import { BookOpenCheck, Lightbulb } from 'lucide-react'

import { cn } from '../../lib/cn'

export function LessonHeading({
  number,
  title,
  know,
  className,
}: {
  number: number
  title: string
  know: string
  className?: string
}) {
  return (
    <header className={cn('not-prose', className)}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-pill bg-brand-soft text-sm font-bold text-brand-ink">
            {number}
          </span>
          <h2 className="text-xl font-bold text-primary sm:text-[22px]">{title}</h2>
        </div>
        <span className="rounded-pill border border-line bg-surface px-3 py-1 text-sm text-muted">
          第 {number} 节
        </span>
      </div>
      <p className="mt-3 flex items-start gap-2 text-body leading-relaxed text-secondary">
        <BookOpenCheck className="mt-1 size-4 shrink-0 text-brand-ink" aria-hidden="true" />
        <span>
          <span className="font-semibold text-primary">学完这节你会知道：</span>
          {know}
        </span>
      </p>
    </header>
  )
}

export function LessonSummary({ children }: { children: string }) {
  return (
    <div
      data-testid="lesson-summary"
      className="mt-6 rounded-control border border-brand/35 bg-brand-soft/55 px-4 py-3"
    >
      <p className="flex items-start gap-2 text-sm leading-relaxed text-primary">
        <Lightbulb
          className="mt-0.5 size-4 shrink-0 text-brand-ink"
          aria-hidden="true"
        />
        <span>
          <span className="font-semibold text-brand-ink">小结：</span>
          {children}
        </span>
      </p>
    </div>
  )
}
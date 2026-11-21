// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2；修改：R2-fix1 2026-11-21
import { cn } from '../../lib/cn'

export interface StepperProps {
  steps: string[]
  current: number
  className?: string
}

export function Stepper({ steps, current, className }: StepperProps) {
  return (
    <ol className={cn('flex items-start gap-0', className)} aria-label="操作步骤">
      {steps.map((step, index) => {
        const active = index === current
        const done = index < current
        return (
          <li key={step} className="flex flex-1 items-start last:flex-none">
            <div className="flex items-center gap-2">
              <span
                aria-current={active ? 'step' : undefined}
                className={cn(
                  'flex size-7 shrink-0 items-center justify-center rounded-pill border text-sm font-semibold',
                  active && 'border-brand bg-brand text-primary',
                  done && 'border-clear bg-clear-soft text-clear',
                  !active && !done && 'border-line bg-surface text-secondary',
                )}
              >
                {index + 1}
              </span>
              <span className={cn('text-sm whitespace-nowrap', active ? 'font-semibold text-primary' : 'text-secondary')}>
                {step}
              </span>
            </div>
            {index < steps.length - 1 && (
              <span className="mx-2 mt-4 h-px flex-1 bg-line" aria-hidden="true" />
            )}
          </li>
        )
      })}
    </ol>
  )
}

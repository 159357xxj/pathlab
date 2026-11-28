// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2；修改：R2-fix1 2026-11-21；修改：R7 2026-11-28
import { cn } from '../../lib/cn'

export interface ProgressBarProps {
  value: number
  max?: number
  label?: string
  /** 只要读屏名称、不显示可见标题时用它，例如测验的进度条。 */
  ariaLabel?: string
  showValue?: boolean
  className?: string
}

export function ProgressBar({
  value,
  max = 100,
  label,
  ariaLabel,
  showValue = false,
  className,
}: ProgressBarProps) {
  const safeMax = max > 0 ? max : 100
  const percent = Math.min(100, Math.max(0, (value / safeMax) * 100))

  return (
    <div className={cn('space-y-2', className)}>
      {(label || showValue) && (
        <div className="flex items-center justify-between gap-3 text-sm">
          {label && <span className="font-medium text-primary">{label}</span>}
          {showValue && <span className="text-secondary">{Math.round(percent)}%</span>}
        </div>
      )}
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={value}
        aria-label={ariaLabel ?? label}
        className="h-2 overflow-hidden rounded-pill bg-panel"
      >
        <div className="h-full rounded-pill bg-brand transition-[width] duration-200" style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}

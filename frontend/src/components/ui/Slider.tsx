// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2；修改：R6B 2026-11-26
import { cn } from '../../lib/cn'

export interface SliderProps {
  label: string
  value: number
  min?: number
  max?: number
  step?: number
  disabled?: boolean
  help?: string
  valueLabel?: string
  /** 给 input 加 data-testid，方便浏览器自查定位。 */
  inputTestId?: string
  onChange?: (value: number) => void
  className?: string
}

export function Slider({
  label,
  value,
  min = 0,
  max = 1,
  step = 0.01,
  disabled = false,
  help,
  valueLabel,
  inputTestId,
  onChange,
  className,
}: SliderProps) {
  return (
    <div className={cn('space-y-2', className)}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm font-medium text-primary">{label}</span>
        <span className="text-sm font-semibold text-brand-ink">
          {valueLabel ?? value.toFixed(2)}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-label={label}
        data-testid={inputTestId}
        onChange={(event) => onChange?.(Number(event.target.value))}
        className="range-brand h-2 w-full cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
      />
      {help && <p className="text-sm leading-relaxed text-secondary">{help}</p>}
    </div>
  )
}

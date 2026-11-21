// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2；修改：R2-fix1 2026-11-21
import { cn } from '../../lib/cn'

export interface SwitchProps {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
  description?: string
  disabled?: boolean
  className?: string
}

export function Switch({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  className,
}: SwitchProps) {
  return (
    <div className={cn('flex items-start gap-3', className)}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'mt-1 inline-flex h-6 w-11 shrink-0 items-center rounded-pill p-0 transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50',
          checked ? 'bg-brand' : 'bg-line',
        )}
      >
        <span
          className={cn(
            'size-5 rounded-pill bg-surface transition-transform duration-150',
            checked && 'translate-x-6',
          )}
        />
      </button>
      <div className="min-w-0">
        <p className="text-sm font-medium text-primary">{label}</p>
        {description && <p className="text-sm text-secondary">{description}</p>}
      </div>
    </div>
  )
}

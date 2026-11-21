// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2
import { cn } from '../../lib/cn'

export type ButtonVariant = 'primary' | 'secondary' | 'text'
export type ButtonSize = 'md' | 'lg'

const base =
  'inline-flex items-center justify-center gap-2 rounded-control font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50'

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-brand text-primary shadow-card hover:bg-brand-hover active:bg-brand-active',
  secondary:
    'border border-line bg-surface text-primary hover:bg-surface-hover active:bg-surface-active',
  text: 'text-brand-ink hover:bg-brand-soft active:bg-brand-soft',
}

const sizes: Record<ButtonSize, string> = {
  md: 'h-10 px-4 text-sm',
  lg: 'h-12 px-6 text-body',
}

export function buttonStyles(
  variant: ButtonVariant = 'primary',
  size: ButtonSize = 'md',
  className?: string,
): string {
  return cn(base, variants[variant], sizes[size], className)
}

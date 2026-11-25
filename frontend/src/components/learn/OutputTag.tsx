// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-26，R6A
import { Calculator, ScanSearch } from 'lucide-react'

import { cn } from '../../lib/cn'

export type OutputTagTone = 'real' | 'rule'

/**
 * 明确区分“模型真实输出”和“网站规则计算”。
 * 教学示意统一使用 ui/DemoTag，避免把示意图误当成模型结果。
 */
export function OutputTag({
  tone = 'real',
  text,
  className,
}: {
  tone?: OutputTagTone
  text?: string
  className?: string
}) {
  const Icon = tone === 'real' ? ScanSearch : Calculator
  const fallback = tone === 'real' ? '模型真实输出' : '网站规则计算'
  return (
    <span
      data-testid="output-tag"
      data-tone={tone}
      className={cn(
        'inline-flex items-center gap-2 rounded-pill px-3 py-1 text-sm font-medium',
        tone === 'real'
          ? 'border border-clear/30 bg-clear-soft text-clear-ink'
          : 'border border-info/30 bg-info-soft text-info-ink',
        className,
      )}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      {text ?? fallback}
    </span>
  )
}
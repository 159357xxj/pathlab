// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-24，R5A；修改：R5A-fix2 2026-11-24
import { ArrowRight, BookOpen, ChevronDown, CircleAlert, X } from 'lucide-react'
import { useId } from 'react'
import { Link } from 'react-router'

import type { KnowledgeCardData } from '../../content/knowledgeCardSchema'
import { cn } from '../../lib/cn'

export interface KnowledgeCardProps {
  card: KnowledgeCardData
  expanded: boolean
  compact?: boolean
  /** 停靠卡片需要按目标左侧的实际空隙收窄，普通卡片不传时保持 300px。 */
  width?: number
  onToggle: () => void
  onClose: () => void
}

export function KnowledgeCard({
  card,
  expanded,
  compact = false,
  width,
  onToggle,
  onClose,
}: KnowledgeCardProps) {
  const detailId = useId()
  const isError = card.kind === 'error'
  const Icon = isError ? CircleAlert : BookOpen
  const accent = isError ? 'bg-suspected' : 'bg-info'
  const iconColor = isError ? 'text-suspected-ink' : 'text-info-ink'

  if (compact) {
    return (
      <button
        type="button"
        data-testid="knowledge-card-pill"
        data-card-id={card.id}
        aria-expanded={false}
        onClick={onToggle}
        className="inline-flex min-h-9 max-w-[300px] items-center gap-1.5 rounded-pill border border-line bg-surface py-1 pl-3 pr-2 text-left text-sm font-medium text-primary shadow-card transition-colors duration-150 hover:bg-surface-hover"
      >
        <span className={cn('size-2 shrink-0 rounded-pill', accent)} aria-hidden="true" />
        <span className="truncate">{card.title}</span>
        <ChevronDown className="size-3.5 shrink-0 text-muted" aria-hidden="true" />
      </button>
    )
  }

  return (
    <article
      data-testid="knowledge-card"
      data-card-id={card.id}
      data-expanded={expanded ? 'true' : 'false'}
      data-card-kind={card.kind}
      className="relative w-[300px] max-w-full overflow-hidden rounded-card border border-line bg-surface py-3 pl-4 pr-3 text-left shadow-pop"
      style={width === undefined ? undefined : { width }}
    >
      <span
        className={cn('absolute inset-y-0 left-0 w-1', accent)}
        aria-hidden="true"
      />

      <div className="flex items-start gap-2">
        <Icon className={cn('mt-0.5 size-4 shrink-0', iconColor)} aria-hidden="true" />
        <h3 className="min-w-0 flex-1 text-sm font-semibold leading-snug text-primary">
          {card.title}
        </h3>
        <button
          type="button"
          aria-label={`关闭知识点卡片：${card.title}`}
          data-testid="knowledge-card-close"
          onClick={onClose}
          className="grid size-7 shrink-0 place-items-center rounded-control text-muted transition-colors duration-150 hover:bg-panel hover:text-primary"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>

      <p className="mt-1.5 text-sm leading-relaxed text-secondary">{card.oneLiner}</p>

      {expanded ? (
        <div id={detailId} className="mt-2 border-t border-line pt-2">
          <p className="text-sm leading-relaxed text-secondary">{card.detail}</p>
          <Link
            to={`/learn${card.learnAnchor}`}
            data-testid="knowledge-card-learn-link"
            className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-brand-ink hover:underline"
          >
            去教学页看详细讲解
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <button
          type="button"
          aria-expanded={false}
          aria-controls={detailId}
          data-testid="knowledge-card-toggle"
          onClick={onToggle}
          className="mt-1 inline-flex min-h-8 items-center gap-1 rounded-control text-sm font-medium text-brand-ink hover:bg-brand-soft"
        >
          展开原理
          <ChevronDown className="size-3.5" aria-hidden="true" />
        </button>
      )}
    </article>
  )
}
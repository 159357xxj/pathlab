// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-24，R5A
import { Lightbulb, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import {
  CORRECTION_CARD_IDS,
  CORRECTION_KINDS,
  CORRECTION_LABELS,
  type CorrectionKind,
} from '../../content/knowledgeCardSchema'
import { getKnowledgeCards } from '../../content/knowledgeCards'
import { KnowledgeCard } from '../knowledge/KnowledgeCard'

export interface CorrectionContext {
  kind: 'item' | 'missing'
  label: string
}

interface CorrectionFlowProps {
  context: CorrectionContext
  onClose: () => void
}

const NO_ANSWER_COPY =
  '上传的图片没有标准答案，网站无法自动判断对错。下面这些知识点可以帮你分析原因。'

export function CorrectionFlow({ context, onClose }: CorrectionFlowProps) {
  const [choice, setChoice] = useState<CorrectionKind | null>(null)
  const [openCardId, setOpenCardId] = useState<string | null>(null)
  const [dismissedCards, setDismissedCards] = useState<ReadonlySet<string>>(
    () => new Set(),
  )
  const panelRef = useRef<HTMLElement>(null)

  // 选完错误类型后卡片区变高，再把它拉到右侧滚动面板顶部，保证内容完整可见。
  useEffect(() => {
    if (choice === null) {
      return
    }
    const panel = panelRef.current
    if (!panel) {
      return
    }
    const aside = panel.closest('aside')
    if (!aside) {
      panel.scrollIntoView({ block: 'start', behavior: 'auto' })
      return
    }
    const offset =
      panel.getBoundingClientRect().top -
      aside.getBoundingClientRect().top -
      12
    aside.scrollBy({ top: offset, behavior: 'auto' })
  }, [choice])

  if (choice === null) {
    return (
      <div
        role="group"
        aria-labelledby="correction-picker-title"
        data-testid="correction-picker"
        className="rounded-card border border-brand/40 bg-brand-soft/45 p-3"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 id="correction-picker-title" className="text-sm font-semibold text-primary">
              你觉得 AI 哪里错了？
            </h3>
            <p className="mt-0.5 text-sm text-secondary">
              {context.kind === 'item' ? `针对“${context.label}”` : context.label}
            </p>
          </div>
          <button
            type="button"
            aria-label="关闭错误反馈"
            onClick={onClose}
            className="grid size-7 shrink-0 place-items-center rounded-control text-muted hover:bg-surface hover:text-primary"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-3 flex flex-col gap-2">
          {CORRECTION_KINDS.map((kind) => (
            <button
              key={kind}
              type="button"
              data-testid={`correction-choice-${kind}`}
              onClick={() => {
                setChoice(kind)
                setOpenCardId(null)
                setDismissedCards(new Set())
              }}
              className="flex min-h-12 items-center justify-between rounded-control border border-line bg-surface px-3 text-left text-sm font-medium text-primary transition-colors duration-150 hover:border-brand hover:bg-surface-hover"
            >
              {CORRECTION_LABELS[kind]}
            </button>
          ))}
        </div>
      </div>
    )
  }

  const cards = getKnowledgeCards(CORRECTION_CARD_IDS[choice]).filter(
    (card) => !dismissedCards.has(card.id),
  )
  const openCard = cards.find((card) => card.id === openCardId)
  const focusedCard = openCard ?? cards[0]
  const otherCards = cards.filter((card) => card !== focusedCard)

  return (
    <section
      ref={panelRef}
      aria-labelledby="correction-cards-title"
      data-testid="correction-cards-panel"
      data-correction-kind={choice}
      data-card-ids={cards.map((card) => card.id).join(',')}
      className="rounded-card border border-info/30 bg-info-soft/50 p-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="flex items-center gap-1.5 text-sm font-semibold text-info-ink">
            <Lightbulb className="size-4" aria-hidden="true" />
            <span id="correction-cards-title">AI 可能出错的地方</span>
          </p>
          <p className="mt-1 text-sm text-secondary">
            {context.kind === 'item' ? `针对“${context.label}”` : context.label}
          </p>
        </div>
        <button
          type="button"
          aria-label="关闭知识点卡片"
          data-testid="correction-panel-close"
          onClick={onClose}
          className="grid size-7 shrink-0 place-items-center rounded-control text-muted hover:bg-surface hover:text-primary"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>

      <p
        data-testid="correction-disclaimer"
        className="mt-2 rounded-control bg-surface/80 px-2.5 py-2 text-sm leading-relaxed text-secondary"
      >
        {NO_ANSWER_COPY}
      </p>

      <div className="mt-3 flex max-w-full flex-col items-start gap-2">
        {cards.length === 0 ? (
          <p className="text-sm text-secondary">
            卡片已关闭，可以换一种判断重新查看。
          </p>
        ) : null}
        {focusedCard ? (
          <KnowledgeCard
            card={focusedCard}
            expanded={Boolean(openCard)}
            onToggle={() =>
              setOpenCardId((current) =>
                current === focusedCard.id ? null : focusedCard.id,
              )
            }
            onClose={() => {
              setDismissedCards((current) => {
                const next = new Set(current)
                next.add(focusedCard.id)
                return next
              })
              setOpenCardId(null)
            }}
          />
        ) : null}
        {otherCards.length > 0 ? (
          <div className="flex max-w-[300px] flex-wrap gap-2">
            {otherCards.map((card) => (
              <KnowledgeCard
                key={card.id}
                card={card}
                compact
                expanded={false}
                onToggle={() => setOpenCardId(card.id)}
                onClose={() =>
                  setDismissedCards((current) => {
                    const next = new Set(current)
                    next.add(card.id)
                    return next
                  })
                }
              />
            ))}
          </div>
        ) : null}
      </div>

      <button
        type="button"
        onClick={() => {
          setChoice(null)
          setOpenCardId(null)
          setDismissedCards(new Set())
        }}
        className="mt-2 inline-flex min-h-8 items-center rounded-control text-sm font-medium text-info-ink hover:underline"
      >
        换一种判断
      </button>
    </section>
  )
}
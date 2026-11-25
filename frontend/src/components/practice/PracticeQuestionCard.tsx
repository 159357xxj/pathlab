// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-25，R5B
/**
 * 练习右侧题目卡：选择题、揭晓三栏、分支反馈和知识点卡片。
 * 选项高度不小于 48px；数字键和回车由页面统一处理，这里只暴露按钮状态。
 */
import { ArrowRight, CircleAlert, CircleCheck, Keyboard, BookOpen } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'

import type { Sample } from '../../content/schema'
import { getKnowledgeCards } from '../../content/knowledgeCards'
import {
  BOX_OPTIONS,
  OCCUPANCY_OPTIONS,
  PRACTICE_QUESTION_TEXT,
  answerLabel,
  type PracticeChoice,
  type PracticeFeedback,
  type PracticeQuestion,
} from '../../lib/practice'
import { Button, Card, ProgressBar, ResultBadge } from '../ui'
import { KnowledgeCard } from '../knowledge/KnowledgeCard'

interface PracticeQuestionCardProps {
  sample: Sample
  question: PracticeQuestion
  index: number
  total: number
  phase: 'answering' | 'revealed'
  selection: PracticeChoice | null
  feedback: PracticeFeedback | null
  onSelect: (choice: PracticeChoice) => void
  onSubmit: () => void
  onNext: () => void
}

interface CardOverride {
  open: boolean
  active: string | null
}

export function PracticeQuestionCard({
  sample,
  question,
  index,
  total,
  phase,
  selection,
  feedback,
  onSelect,
  onSubmit,
  onNext,
}: PracticeQuestionCardProps) {
  const options = question.kind === 'box' ? BOX_OPTIONS : OCCUPANCY_OPTIONS
  const [cardOverride, setCardOverride] = useState<CardOverride | null>(null)
  const revealed = phase === 'revealed' && feedback !== null
  const cards = feedback ? getKnowledgeCards(feedback.cards) : []
  const defaultOpen = Boolean(feedback?.autoOpenCard)
  const cardsOpen = cardOverride?.open ?? defaultOpen
  const activeCardId = cardOverride?.active ?? cards[0]?.id ?? null
  const activeCard = cards.find((card) => card.id === activeCardId) ?? cards[0]

  const openCards = () => {
    setCardOverride({ open: true, active: cards[0]?.id ?? null })
  }

  return (
    <Card
      className="p-4"
      data-testid="practice-panel"
      data-question-id={question.id}
      data-question-kind={question.kind}
      data-phase={phase}
      data-is-missed={question.isMissed ? 'true' : 'false'}
      data-sample-id={sample.id}
    >
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm font-semibold text-primary" data-testid="practice-progress">
          第 {index + 1} / {total} 题
        </p>
        <span className="rounded-pill bg-panel px-2.5 py-0.5 text-sm text-secondary">
          {question.kind === 'box' ? '检测框' : '占用判断'}
        </span>
      </div>
      <ProgressBar className="mt-3" value={index + 1} max={total} />

      <p className="mt-5 text-sm font-medium text-brand-ink">
        当前目标：{question.targetLabel}
      </p>
      {question.isMissed ? (
        <p className="mt-1 rounded-control bg-info-soft px-3 py-2 text-sm leading-relaxed text-info-ink">
          AI 没有画出这个目标的框，画布上显示的是标准答案虚线框。
        </p>
      ) : null}

      <h2 className="mt-2 text-lg font-semibold text-primary" data-testid="practice-question">
        {PRACTICE_QUESTION_TEXT[question.kind]}
      </h2>

      {!revealed ? (
        <>
          <div
            className={`mt-4 grid gap-2 ${question.kind === 'box' ? 'sm:grid-cols-2' : ''}`}
            role="group"
            aria-label="选项"
          >
            {options.map((option, optionIndex) => {
              const selected = selection === option.value
              return (
                <button
                  key={option.value}
                  type="button"
                  data-testid={`practice-option-${optionIndex + 1}`}
                  data-value={option.value}
                  aria-pressed={selected}
                  aria-keyshortcuts={String(optionIndex + 1)}
                  onClick={() => onSelect(option.value)}
                  className={[
                    'flex min-h-12 items-center gap-3 rounded-control border px-3 py-2 text-left text-sm transition-colors duration-150',
                    selected
                      ? 'border-brand bg-brand-soft font-semibold text-primary'
                      : 'border-line bg-surface text-secondary hover:bg-surface-hover hover:text-primary',
                  ].join(' ')}
                >
                  <span
                    className={[
                      'grid size-6 shrink-0 place-items-center rounded-control border text-sm font-semibold',
                      selected
                        ? 'border-brand bg-brand text-primary'
                        : 'border-line bg-panel text-muted',
                    ].join(' ')}
                    aria-hidden="true"
                  >
                    {optionIndex + 1}
                  </span>
                  <span className="min-w-0 flex-1">{option.label}</span>
                </button>
              )
            })}
          </div>

          <p className="mt-3 flex items-center gap-1.5 text-sm text-muted">
            <Keyboard className="size-3.5" aria-hidden="true" />
            数字键 1 到 {options.length} 选择，回车看答案或进入下一题
          </p>

          <Button
            className="mt-5 w-full"
            size="lg"
            disabled={!selection}
            onClick={onSubmit}
            data-testid="practice-submit"
          >
            看答案
          </Button>
        </>
      ) : null}

      {revealed && feedback ? (
        <div
          key={`${question.id}-reveal`}
          className="practice-reveal mt-5 border-t border-line pt-5"
          data-testid="practice-reveal"
          data-student-correct={feedback.studentCorrect ? 'true' : 'false'}
          data-ai-correct={feedback.aiCorrect ? 'true' : 'false'}
          aria-live="polite"
        >
          <div className="grid grid-cols-3 gap-2" data-testid="practice-comparison">
            <div className="rounded-control bg-panel p-3">
              <p className="text-sm text-secondary">你的选择</p>
              <p
                className="mt-1 text-sm font-semibold text-primary"
                data-testid="practice-your-choice"
              >
                {answerLabel(question, selection ?? question.standardAnswer)}
              </p>
              <ResultBadge className="mt-2" correct={feedback.studentCorrect} />
            </div>
            <div className="rounded-control bg-panel p-3">
              <p className="text-sm text-secondary">AI 的结果</p>
              <p
                className="mt-1 text-sm font-semibold text-primary"
                data-testid="practice-ai-result"
              >
                {answerLabel(question, question.aiAnswer)}
              </p>
              <ResultBadge className="mt-2" correct={feedback.aiCorrect} />
            </div>
            <div className="rounded-control bg-panel p-3">
              <p className="text-sm text-secondary">标准答案</p>
              <p
                className="mt-1 text-sm font-semibold text-primary"
                data-testid="practice-standard-answer"
              >
                {answerLabel(question, question.standardAnswer)}
              </p>
              <span className="mt-2 inline-flex rounded-pill bg-surface px-2 py-0.5 text-sm text-secondary">
                参考答案
              </span>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-secondary">
            <span data-testid="practice-iou">
              IoU = {question.iou.toFixed(2)}
              {question.isMissed ? '（AI 没有框）' : ''}
            </span>
            <Link
              to="/learn#iou"
              className="font-medium text-brand-ink hover:underline"
              data-testid="practice-iou-link"
            >
              去 IoU 量尺看看
            </Link>
          </div>

          <div
            className={`mt-4 rounded-control p-3 ${
              feedback.tone === 'success'
                ? 'bg-clear-soft text-clear-ink'
                : 'bg-suspected-soft text-suspected-ink'
            }`}
            data-testid="practice-feedback"
          >
            <p className="flex items-start gap-2 text-sm font-semibold">
              {feedback.tone === 'success' ? (
                <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              ) : (
                <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              )}
              <span data-testid="practice-feedback-title">{feedback.title}</span>
            </p>
            <p className="mt-1 text-sm leading-relaxed text-secondary">{feedback.body}</p>
            {feedback.note ? (
              <p
                className="mt-1 text-sm font-medium text-primary"
                data-testid="practice-feedback-note"
              >
                {feedback.note}
              </p>
            ) : null}
          </div>

          {cards.length > 0 ? (
            <div className="mt-3" data-testid="practice-card-area">
              {!cardsOpen ? (
                <Button
                  variant="secondary"
                  size="md"
                  onClick={openCards}
                  data-testid="practice-card-button"
                >
                  <BookOpen className="size-4" aria-hidden="true" />
                  查看知识点卡片
                </Button>
              ) : activeCard ? (
                <div className="space-y-2" data-testid="practice-card-group">
                  <KnowledgeCard
                    card={activeCard}
                    expanded
                    width={336}
                    onToggle={openCards}
                    onClose={() => setCardOverride({ open: false, active: null })}
                  />
                  {cards.length > 1 ? (
                    <div className="flex flex-wrap gap-2">
                      {cards
                        .filter((card) => card.id !== activeCard.id)
                        .map((card) => (
                          <KnowledgeCard
                            key={card.id}
                            card={card}
                            compact
                            expanded={false}
                            onToggle={() =>
                              setCardOverride({ open: true, active: card.id })
                            }
                            onClose={() =>
                              setCardOverride({ open: false, active: null })
                            }
                          />
                        ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}

          <Button
            className="mt-5 w-full"
            size="lg"
            onClick={onNext}
            data-testid="practice-next"
          >
            {index + 1 >= total ? '查看总结' : '下一题'}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        </div>
      ) : null}
    </Card>
  )
}
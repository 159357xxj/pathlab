// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-25，R5B；修改：R5B-fix1 2026-11-25
/** 练习总结：答对题数、本图涉及的知识点胶囊和下一步按钮。成绩只在本页内存中。 */
import { ArrowRight, BookOpen, RotateCcw, Shuffle } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'

import {
  summaryFeedback,
  summaryFeedbackKey,
} from '../../content/feedbackTemplates'
import type { Sample } from '../../content/schema'
import { getKnowledgeCards } from '../../content/knowledgeCards'
import {
  summaryCardIds,
  type PracticeAnswerRecord,
  type PracticeQuestion,
} from '../../lib/practice'
import { Button, Card, buttonStyles } from '../ui'
import { KnowledgeCard } from '../knowledge/KnowledgeCard'

interface PracticeSummaryProps {
  sample: Sample
  questions: readonly PracticeQuestion[]
  answers: readonly PracticeAnswerRecord[]
  onRestart: () => void
  onChangeSample: () => void
}

export function PracticeSummary({
  sample,
  questions,
  answers,
  onRestart,
  onChangeSample,
}: PracticeSummaryProps) {
  const [activeCardId, setActiveCardId] = useState<string | null>(null)
  const score = answers.filter((answer) => answer.studentCorrect).length
  const total = questions.length
  const scoreNote = summaryFeedback(summaryFeedbackKey(score, total))
  const cards = getKnowledgeCards(summaryCardIds(answers))
  const activeCard =
    cards.find((card) => card.id === activeCardId) ?? null

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4" data-testid="practice-summary">
      <Card className="p-6">
        <p className="text-sm font-medium text-brand-ink">练习完成</p>
        <h1 className="mt-1 text-2xl font-bold text-primary">
          {sample.title}
        </h1>
        <div className="mt-5 flex flex-wrap items-end gap-x-6 gap-y-2">
          <p className="text-lg font-semibold text-primary" data-testid="practice-score">
            答对 {score} / {total} 题
          </p>
          <p className="text-sm text-secondary" data-testid="practice-score-note">
            {scoreNote}
          </p>
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-pill bg-panel">
          <div
            className="h-full rounded-pill bg-brand transition-[width] duration-200"
            style={{ width: `${total > 0 ? (score / total) * 100 : 0}%` }}
          />
        </div>
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <Button size="lg" onClick={onRestart} data-testid="practice-restart">
          <RotateCcw className="size-4" aria-hidden="true" />
          再练一次
        </Button>
        <Button
          size="lg"
          variant="secondary"
          onClick={onChangeSample}
          data-testid="practice-change-sample"
        >
          <Shuffle className="size-4" aria-hidden="true" />
          换一张示例
        </Button>
        <Link
          to="/learn"
          className={buttonStyles('text', 'lg')}
          data-testid="practice-go-learn"
        >
          去学原理
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>

      <Card className="p-6">
        <h2 className="text-lg font-semibold text-primary">本图涉及的知识点</h2>
        <p className="mt-1 text-sm text-secondary">
          点一个胶囊展开卡片；成绩只在当前页面显示，不保存。
        </p>
        {cards.length > 0 ? (
          <>
            <div className="mt-4 flex flex-wrap gap-2" data-testid="practice-summary-cards">
              {cards.map((card) => {
                const active = card.id === activeCardId
                return (
                  <button
                    key={card.id}
                    type="button"
                    data-testid={`practice-summary-card-${card.id}`}
                    aria-pressed={active}
                    onClick={() =>
                      setActiveCardId((current) =>
                        current === card.id ? null : card.id,
                      )
                    }
                    className={[
                      'inline-flex min-h-9 items-center gap-2 rounded-pill border px-3 py-1 text-sm font-medium transition-colors duration-150',
                      active
                        ? 'border-brand bg-brand-soft text-brand-ink'
                        : 'border-line bg-surface text-secondary hover:bg-surface-hover hover:text-primary',
                    ].join(' ')}
                  >
                    <BookOpen className="size-3.5" aria-hidden="true" />
                    {card.title}
                  </button>
                )
              })}
            </div>
            {activeCard ? (
              <div className="mt-4 scroll-mb-28" data-testid="practice-summary-card-detail">
                <KnowledgeCard
                  card={activeCard}
                  expanded
                  width={360}
                  onToggle={() => setActiveCardId(null)}
                  onClose={() => setActiveCardId(null)}
                />
              </div>
            ) : (
              <p className="mt-4 text-sm text-muted">点上面的胶囊就能打开卡片。</p>
            )}
          </>
        ) : (
          <p className="mt-4 rounded-control bg-panel px-3 py-2 text-sm text-secondary">
            这张示例没有出现 AI 判错或你答错的知识点，可以换一张示例继续练。
          </p>
        )}
      </Card>
    </div>
  )
}
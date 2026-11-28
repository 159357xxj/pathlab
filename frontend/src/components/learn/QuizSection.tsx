// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R7；修改：R7-fix1 2026-11-28（新增当前案例面板）；修改：R7-fix2 2026-11-28（补记本轮修改记录）
/**
 * 教学页末尾的互动测验。一次显示一题，作答后立刻判对错并给出解释；
 * 答错时可以就地展开对应的知识点卡片；全部完成后汇总答对题数和需要复习的知识点。
 * 题库在 content/quiz.json，界面文案在 lessons.json 的 sections.quiz，成绩不保存。
 */
import { Check, ChevronDown, CircleAlert, RotateCcw, X } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import { getKnowledgeCard } from '../../content/knowledgeCards'
import { lessons } from '../../content/lessons'
import { quizQuestions } from '../../content/quiz'
import { buildQuizRun, gradeAnswer, summarizeQuiz } from '../../lib/quiz'
import { cn } from '../../lib/cn'
import { useCaseStore } from '../../store/caseStore'
import { KnowledgeCard } from '../knowledge/KnowledgeCard'
import { Button, ProgressBar } from '../ui'

type QuizCopy = typeof lessons.sections.quiz

function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  )
}

/**
 * useCurrentCase 的题旁边展示“本题的当前案例”：缩略图、来源、阈值、检测结果数和分数。
 * 数据全部来自页面已有的状态（预设示例或本次检测），不重新推理、不编造数值。
 */
function CurrentCasePanel({ copy }: { copy: QuizCopy }) {
  const imageUrl = useCaseStore((state) => state.imageUrl)
  const imageName = useCaseStore((state) => state.imageName)
  const sample = useCaseStore((state) => state.sample)
  const detections = useCaseStore((state) => state.detections) ?? []
  const threshold = useCaseStore((state) => state.threshold)
  const polygons = useCaseStore((state) => state.polygons)

  if (!imageUrl) {
    return (
      <p
        className="mt-3 rounded-control border border-dashed border-line bg-panel/60 px-3 py-2 text-sm text-secondary"
        data-testid="quiz-current-case"
        data-case-ready="false"
      >
        {copy.currentCaseEmpty}
      </p>
    )
  }

  const visible = detections
    .filter((target) => target.confidence >= threshold)
    .slice()
    .sort((first, second) => second.confidence - first.confidence)
    .slice(0, 3)

  return (
    <div
      className="mt-3 rounded-control border border-line bg-panel/60 p-3"
      data-testid="quiz-current-case"
      data-case-ready="true"
      data-detections={detections.length}
      data-polygons={polygons.length}
      data-threshold={threshold}
    >
      <div className="flex items-start gap-3">
        <img
          src={imageUrl}
          alt={`当前案例缩略图：${imageName ?? '未命名图片'}`}
          className="size-16 shrink-0 rounded-control border border-line object-cover"
        />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-primary">{copy.currentCasePanelTitle}</p>
          <p className="mt-0.5 break-all text-sm text-secondary">
            {sample?.title ?? imageName ?? '未命名图片'}
          </p>
          <p className="mt-1 text-sm text-muted">
            {copy.currentCaseThreshold} {threshold.toFixed(2)} · {copy.currentCaseDetections}{' '}
            {detections.length} 个 · {copy.currentCaseRegions} {polygons.length} 个
          </p>
        </div>
      </div>

      {visible.length > 0 ? (
        <ul className="mt-2 flex flex-wrap gap-2" data-testid="quiz-current-case-list">
          {visible.map((target, index) => (
            <li
              key={target.id}
              data-testid={`quiz-case-target-${index + 1}`}
              className="rounded-pill bg-surface px-2.5 py-1 text-sm text-secondary"
            >
              {target.label_zh}{' '}
              <span className="font-semibold text-primary">
                {Math.round(target.confidence * 100)}%
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-secondary">阈值以上没有检测结果。</p>
      )}

      <p className="mt-2 text-sm text-muted">
        {sample?.placeholder ? copy.currentCasePlaceholder : copy.currentCaseReal}。
        {copy.currentCaseNote}
      </p>
    </div>
  )
}

/** 每点一次“重新测验”就换一个 key，重新生成打乱后的题目和选项。 */
export function QuizSection() {
  const copy = lessons.sections.quiz
  const [round, setRound] = useState(0)

  if (quizQuestions.length === 0) {
    return (
      <p className="mt-5 rounded-control bg-panel px-4 py-8 text-center text-sm text-secondary">
        {copy.emptyState}
      </p>
    )
  }

  return <QuizRunner key={round} copy={copy} onRestart={() => setRound((value) => value + 1)} />
}

interface QuizRunnerProps {
  copy: QuizCopy
  onRestart: () => void
}

function QuizRunner({ copy, onRestart }: QuizRunnerProps) {
  const [run] = useState(() => buildQuizRun(quizQuestions))
  const [index, setIndex] = useState(0)
  const [selections, setSelections] = useState<Array<string | null>>(() =>
    run.map(() => null),
  )
  const [openCardId, setOpenCardId] = useState<string | null>(null)

  const total = run.length
  const finished = index >= total
  const current = finished ? null : run[index]
  const selection = selections[index] ?? null
  const revealed = selection !== null
  const correct = current ? gradeAnswer(current.question, selection) : false
  const summary = summarizeQuiz(run, selections)

  const select = useCallback(
    (option: string) => {
      if (!current || selection !== null) {
        return
      }
      setSelections((previous) => {
        const next = [...previous]
        next[index] = option
        return next
      })
    },
    [current, index, selection],
  )

  const next = useCallback(() => {
    if (finished || selection === null) {
      return
    }
    setOpenCardId(null)
    setIndex((value) => Math.min(value + 1, total))
  }, [finished, selection, total])

  // 键盘：数字键选答案，回车进入下一题；输入框里打字时不拦截。
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) {
        return
      }
      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return
      }
      if (finished || !current) {
        return
      }
      if (!revealed) {
        const number = Number(event.key)
        if (Number.isInteger(number) && number >= 1 && number <= current.options.length) {
          event.preventDefault()
          select(current.options[number - 1])
        }
        return
      }
      if (event.key === 'Enter' && !target?.closest('a, button, [role="button"]')) {
        event.preventDefault()
        next()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [current, finished, next, revealed, select])

  if (finished || !current) {
    const scoreLine = fill(copy.score, { correct: summary.correct, total: summary.total })
    const ratio = summary.total === 0 ? 1 : summary.correct / summary.total
    const verdict =
      summary.review.length === 0
        ? copy.scoreGreat
        : ratio >= 0.7
          ? copy.scoreOk
          : copy.scoreLow
    const openCard = openCardId ? getKnowledgeCard(openCardId) : undefined

    return (
      <div className="mt-5" data-testid="quiz-summary">
        <div className="rounded-card border border-line bg-panel/60 p-5">
          <p className="text-sm font-medium text-brand-ink">{copy.summaryTitle}</p>
          <p className="mt-1 text-2xl font-bold text-primary" data-testid="quiz-score">
            {scoreLine}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-secondary">{verdict}</p>
        </div>

        <div className="mt-4">
          <h3 className="text-sm font-semibold text-primary">{copy.reviewLabel}</h3>
          {summary.review.length === 0 ? (
            <p
              className="mt-2 flex items-center gap-2 text-sm text-clear-ink"
              data-testid="quiz-review-empty"
            >
              <Check className="size-4" aria-hidden="true" />
              {copy.reviewEmpty}
            </p>
          ) : (
            <>
              <ul className="mt-2 flex flex-wrap gap-2" data-testid="quiz-review-list">
                {summary.review.map((item) => {
                  const card = getKnowledgeCard(item.cardId)
                  if (!card) {
                    return null
                  }
                  const expanded = openCardId === item.cardId
                  return (
                    <li key={item.cardId}>
                      <button
                        type="button"
                        data-testid={`quiz-review-pill-${item.cardId}`}
                        aria-expanded={expanded}
                        onClick={() => setOpenCardId(expanded ? null : item.cardId)}
                        className={cn(
                          'inline-flex min-h-9 items-center gap-1.5 rounded-pill border px-3 py-1 text-sm font-medium transition-colors duration-150',
                          expanded
                            ? 'border-brand bg-brand-soft text-brand-ink'
                            : 'border-line bg-surface text-primary hover:bg-surface-hover',
                        )}
                      >
                        <span
                          className={cn(
                            'size-2 shrink-0 rounded-pill',
                            card.kind === 'error' ? 'bg-suspected' : 'bg-info',
                          )}
                          aria-hidden="true"
                        />
                        {card.title}
                        <ChevronDown className="size-3.5 shrink-0 text-muted" aria-hidden="true" />
                      </button>
                    </li>
                  )
                })}
              </ul>
              <p className="mt-2 text-sm text-muted">{copy.reviewNote}</p>
              {openCard ? (
                <div className="mt-3" data-testid="quiz-review-card">
                  <KnowledgeCard
                    card={openCard}
                    expanded
                    onToggle={() => setOpenCardId(null)}
                    onClose={() => setOpenCardId(null)}
                  />
                </div>
              ) : null}
            </>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button onClick={onRestart} data-testid="quiz-restart">
            <RotateCcw className="size-4" aria-hidden="true" />
            {copy.restart}
          </Button>
          <span className="text-sm text-muted">{copy.noScoreNote}</span>
        </div>
      </div>
    )
  }

  const card = getKnowledgeCard(current.question.cardId)

  return (
    <div className="mt-5" data-testid="quiz-section">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-primary" data-testid="quiz-progress">
          {fill(copy.progress, { current: index + 1, total })}
        </p>
        <span className="text-sm text-muted">{copy.keyboardHint}</span>
      </div>
      <ProgressBar
        className="mt-2"
        value={index + 1}
        max={total}
        ariaLabel={fill(copy.progress, { current: index + 1, total })}
      />

      <p className="mt-4 rounded-control bg-panel px-3 py-2 text-sm leading-relaxed text-secondary">
        {copy.intro.replace('{total}', String(total))}
      </p>

      <div className="mt-4">
        <div className="flex flex-wrap items-start gap-2">
          <h3 className="text-lg font-semibold text-primary" data-testid="quiz-stem">
            {current.question.stem}
          </h3>
          {current.question.useCurrentCase ? (
            <span className="rounded-pill bg-brand-soft px-2.5 py-0.5 text-sm font-medium text-brand-ink">
              {copy.currentCaseTag}
            </span>
          ) : null}
        </div>

        {current.question.useCurrentCase ? <CurrentCasePanel copy={copy} /> : null}

        <ul className="mt-3 space-y-2">
          {current.options.map((option, optionIndex) => {
            const chosen = selection === option
            return (
              <li key={`${current.question.id}-${option}`}>
                <button
                  type="button"
                  data-testid={`quiz-option-${optionIndex + 1}`}
                  aria-pressed={chosen}
                  disabled={revealed}
                  onClick={() => select(option)}
                  className={cn(
                    'flex w-full items-start gap-3 rounded-control border px-3 py-2 text-left text-sm transition-colors duration-150',
                    chosen
                      ? 'border-brand bg-brand-soft font-semibold text-brand-ink'
                      : 'border-line bg-surface text-primary hover:bg-surface-hover',
                    revealed && !chosen ? 'opacity-70' : '',
                  )}
                >
                  <span
                    className={cn(
                      'mt-0.5 grid size-6 shrink-0 place-items-center rounded-pill text-sm font-semibold',
                      chosen ? 'bg-brand text-primary' : 'bg-panel text-secondary',
                    )}
                    aria-hidden="true"
                  >
                    {optionIndex + 1}
                  </span>
                  <span className="min-w-0">{option}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </div>

      {revealed ? (
        <div
          className="practice-reveal mt-4 rounded-card border border-line bg-surface p-4"
          data-testid="quiz-feedback"
          role="status"
        >
          <p
            className={cn(
              'flex items-center gap-2 font-semibold',
              correct ? 'text-clear-ink' : 'text-suspected-ink',
            )}
            data-testid="quiz-verdict"
          >
            {correct ? (
              <Check className="size-5 shrink-0" aria-hidden="true" />
            ) : (
              <X className="size-5 shrink-0" aria-hidden="true" />
            )}
            {correct ? copy.correct : copy.wrong}
          </p>
          {!correct ? (
            <p className="mt-2 text-sm leading-relaxed text-secondary" data-testid="quiz-answer">
              <span className="font-medium text-primary">{copy.answerLabel}：</span>
              {current.question.answer}
            </p>
          ) : null}
          <p className="mt-2 text-sm leading-relaxed text-secondary" data-testid="quiz-explanation">
            <span className="font-medium text-primary">{copy.explanationLabel}：</span>
            {current.question.explanation}
          </p>

          {!correct && card ? (
            <div className="mt-3">
              <button
                type="button"
                data-testid="quiz-card-toggle"
                aria-expanded={openCardId === card.id}
                onClick={() => setOpenCardId(openCardId === card.id ? null : card.id)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-pill border border-line bg-surface px-3 py-1 text-sm font-medium text-brand-ink hover:bg-brand-soft"
              >
                <CircleAlert className="size-3.5 shrink-0" aria-hidden="true" />
                {fill(copy.openCard, { title: card.title })}
              </button>
              {openCardId === card.id ? (
                <div className="mt-2" data-testid="quiz-card">
                  <KnowledgeCard
                    card={card}
                    expanded
                    onToggle={() => setOpenCardId(null)}
                    onClose={() => setOpenCardId(null)}
                  />
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="mt-4 flex justify-end">
            <Button onClick={next} data-testid="quiz-next">
              {index + 1 >= total ? copy.finish : copy.next}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
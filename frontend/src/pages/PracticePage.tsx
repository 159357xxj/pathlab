// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2；修改：R2-fix1 2026-11-21；修改：R5B 2026-11-25；修改：R5B-fix1 2026-11-25；修改：R7 2026-11-28
import { Info, LoaderCircle } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'

import { SampleGallery } from '../components/canvas/SampleGallery'
import { PracticeCanvas } from '../components/practice/PracticeCanvas'
import { PracticeQuestionCard } from '../components/practice/PracticeQuestionCard'
import { PracticeSummary } from '../components/practice/PracticeSummary'
import { Button, Card, buttonStyles } from '../components/ui'
import type { Sample } from '../content/schema'
import {
  buildPracticeFeedback,
  questionsForSample,
  type PracticeAnswerRecord,
  type PracticeChoice,
} from '../lib/practice'
import {
  featuredSample,
  loadSample,
  loadSampleIndex,
  sampleImageSrc,
} from '../lib/samples'
import { useCaseStore } from '../store/caseStore'

interface PracticeSessionProps {
  sample: Sample
  onChangeSample: () => void
}

function PracticeSession({ sample, onChangeSample }: PracticeSessionProps) {
  const questions = useMemo(() => questionsForSample(sample), [sample])
  const [index, setIndex] = useState(0)
  const [phase, setPhase] = useState<'answering' | 'revealed' | 'summary'>(
    questions.length > 0 ? 'answering' : 'summary',
  )
  const [selection, setSelection] = useState<PracticeChoice | null>(null)
  const [answers, setAnswers] = useState<PracticeAnswerRecord[]>([])
  const current = questions[index] ?? null
  const feedback =
    phase === 'revealed' && current && selection
      ? buildPracticeFeedback(current, selection, sample)
      : null

  const submit = useCallback(() => {
    if (!current || !selection || phase !== 'answering') {
      return
    }
    const result = buildPracticeFeedback(current, selection, sample)
    setAnswers((previous) => [
      ...previous,
      {
        questionId: current.id,
        choice: selection,
        studentCorrect: result.studentCorrect,
        aiCorrect: result.aiCorrect,
        cards: result.cards,
      },
    ])
    setPhase('revealed')
  }, [current, phase, sample, selection])

  const next = useCallback(() => {
    if (phase !== 'revealed') {
      return
    }
    if (index + 1 >= questions.length) {
      setPhase('summary')
      return
    }
    setIndex((currentIndex) => currentIndex + 1)
    setSelection(null)
    setPhase('answering')
  }, [index, phase, questions.length])

  const restart = useCallback(() => {
    setIndex(0)
    setSelection(null)
    setAnswers([])
    setPhase(questions.length > 0 ? 'answering' : 'summary')
  }, [questions.length])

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

      const insideLink = Boolean(target?.closest('a'))
      const insideControl = Boolean(
        target?.closest('a, button, [role="button"]'),
      )

      if (phase === 'answering' && current) {
        const options =
          current.kind === 'box'
            ? ['right', 'offset', 'wrong_class', 'false_positive']
            : ['yes', 'no', 'unsure']
        const number = Number(event.key)
        if (
          Number.isInteger(number) &&
          number >= 1 &&
          number <= options.length
        ) {
          event.preventDefault()
          setSelection(options[number - 1] as PracticeChoice)
          return
        }
        if (event.key === 'Enter' && selection && !insideLink) {
          event.preventDefault()
          submit()
        }
        return
      }

      if (phase === 'revealed' && event.key === 'Enter' && !insideControl) {
        event.preventDefault()
        next()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [current, next, phase, selection, submit])

  if (phase === 'summary' || !current) {
    return (
      <PracticeSummary
        sample={sample}
        questions={questions}
        answers={answers}
        onRestart={restart}
        onChangeSample={onChangeSample}
      />
    )
  }

  return (
    <div className="grid min-h-0 gap-6 lg:h-[calc(100svh-18.5rem)] lg:min-h-[28rem] lg:grid-cols-[minmax(0,1fr)_400px]">
      <section
        aria-label="练习画布"
        className="flex min-h-[320px] flex-col gap-3 lg:min-h-0"
      >
        <PracticeCanvas
          sample={sample}
          question={current}
          revealed={phase === 'revealed'}
          index={index}
          total={questions.length}
        />
      </section>
      <aside
        aria-label="练习题目"
        className="min-h-0 lg:overflow-y-auto lg:overscroll-contain lg:pr-1"
      >
        <PracticeQuestionCard
          key={current.id}
          sample={sample}
          question={current}
          index={index}
          total={questions.length}
          phase={phase}
          selection={selection}
          feedback={feedback}
          onSelect={setSelection}
          onSubmit={submit}
          onNext={next}
        />
      </aside>
    </div>
  )
}

export function PracticePage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const sample = useCaseStore((state) => state.sample)
  const loadSampleCase = useCaseStore((state) => state.loadSampleCase)
  const [loading, setLoading] = useState(() => {
    const current = useCaseStore.getState()
    const requested = searchParams.get('sample')
    if (requested) {
      return current.sample?.id !== requested
    }
    if (searchParams.get('featured') === '1') {
      return true
    }
    return !current.sample
  })
  const [error, setError] = useState<string | null>(null)
  // 直接打开 /practice 时没有当前案例，会自动载入精选示例；这里记一笔并在页面上说明。
  const [autoLoaded, setAutoLoaded] = useState(false)
  const [galleryOpen, setGalleryOpen] = useState(false)
  const [sessionVersion, setSessionVersion] = useState(0)
  const requestedSample = searchParams.get('sample')
  const featuredRequested = searchParams.get('featured') === '1'

  useEffect(() => {
    let active = true
    const current = useCaseStore.getState()

    if (requestedSample) {
      if (current.sample?.id === requestedSample) {
        return
      }
    } else if (!featuredRequested && current.sample) {
      // 检测页进入时沿用 store 里的当前示例；首页入口则强制重新载入 featured。
      return
    }

    const load = async () => {
      setLoading(true)
      setError(null)
      try {
        let loaded: Sample
        if (requestedSample) {
          loaded = await loadSample(requestedSample)
        } else {
          const entries = await loadSampleIndex()
          const entry = featuredSample(entries)
          if (!entry) {
            throw new Error('还没有可练习的示例。')
          }
          loaded = await loadSample(entry.id)
        }
        if (!active) {
          return
        }
        loadSampleCase(loaded, sampleImageSrc(loaded.image))
        setSessionVersion((version) => version + 1)
        setAutoLoaded(!requestedSample)
      } catch (reason) {
        if (active) {
          setError(reason instanceof Error ? reason.message : '示例载入失败，请稍后重试。')
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    void load()
    return () => {
      active = false
    }
  }, [featuredRequested, loadSampleCase, requestedSample])

  const selectSample = useCallback(
    async (sampleId: string) => {
      const loaded = await loadSample(sampleId)
      loadSampleCase(loaded, sampleImageSrc(loaded.image))
      setSessionVersion((version) => version + 1)
      setGalleryOpen(false)
      setError(null)
      setAutoLoaded(false)
      setSearchParams({ sample: sampleId }, { replace: true })
    },
    [loadSampleCase, setSearchParams],
  )

  const retry = () => {
    setError(null)
    setLoading(true)
    const current = useCaseStore.getState()
    const target = requestedSample
    const load = async () => {
      try {
        if (target) {
          const loaded = await loadSample(target)
          loadSampleCase(loaded, sampleImageSrc(loaded.image))
        } else {
          const entries = await loadSampleIndex()
          const entry = featuredSample(entries)
          if (!entry) {
            throw new Error('还没有可练习的示例。')
          }
          const loaded = await loadSample(entry.id)
          loadSampleCase(loaded, sampleImageSrc(loaded.image))
        }
        setSessionVersion((version) => version + 1)
        setAutoLoaded(!target)
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : '示例载入失败，请稍后重试。')
      } finally {
        setLoading(false)
      }
    }
    // 只用于失败后的手动重试；如果 store 已经就绪，直接回到练习。
    if (!requestedSample && !featuredRequested && current.sample) {
      setLoading(false)
      setError(null)
      return
    }
    void load()
  }

  const sampleReady =
    Boolean(sample) && (!requestedSample || sample?.id === requestedSample)
  const awaitingRequested =
    Boolean(requestedSample) && sample?.id !== requestedSample
  const showLoading =
    loading || awaitingRequested || (!sample && !error)
  const ready = sampleReady && !showLoading

  return (
    <div className="flex min-h-0 flex-col">
      <header className="mb-3 flex shrink-0 flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-brand-ink">练习模式</p>
          <h1 className="mt-1 text-2xl font-bold text-primary">先猜后看练习</h1>
          <p className="mt-1 text-sm text-secondary">
            AI 的占用判断和错误标记已隐藏；先自己作答，再揭晓 AI 结果和标准答案。
          </p>
        </div>
        <Link
          to="/detect"
          className={buttonStyles('secondary', 'md')}
          data-testid="practice-exit"
        >
          退出练习
        </Link>
      </header>

      {error && !sampleReady ? (
        <Card className="mx-auto mt-6 w-full max-w-xl p-6" data-testid="practice-error">
          <h2 className="text-lg font-semibold text-primary">练习示例载入失败</h2>
          <p className="mt-2 text-sm leading-relaxed text-secondary">{error}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={retry}>重试</Button>
            <Link to="/detect" className={buttonStyles('secondary', 'md')}>
              返回检测页
            </Link>
          </div>
        </Card>
      ) : showLoading ? (
        <Card className="flex flex-1 items-center justify-center" data-testid="practice-loading">
          <div className="flex items-center gap-3 text-secondary">
            <LoaderCircle className="size-5 animate-spin text-brand-ink" aria-hidden="true" />
            正在载入练习示例…
          </div>
        </Card>
      ) : ready && sample ? (
        <>
          {autoLoaded ? (
            <Card className="mb-3 py-3" data-testid="practice-auto-sample-notice">
              <p className="flex items-start gap-2 text-sm leading-relaxed text-secondary">
                <Info className="mt-0.5 size-4 shrink-0 text-brand-ink" aria-hidden="true" />
                <span>
                  还没有当前案例，已自动载入精选示例「{sample.title}」。练习只使用预设示例；
                  也可以点右上角换一张示例。
                </span>
              </p>
            </Card>
          ) : null}
          <PracticeSession
            key={`${sample.id}:${sessionVersion}`}
            sample={sample}
            onChangeSample={() => setGalleryOpen(true)}
          />
        </>
      ) : (
        <Card className="mx-auto mt-6 w-full max-w-xl p-6" data-testid="practice-empty">
          <h2 className="text-lg font-semibold text-primary">还没有可练习的示例</h2>
          <p className="mt-2 text-sm text-secondary">
            先到检测页载入一张预设示例，再开始先猜后看练习。
          </p>
          <Link to="/detect" className={buttonStyles('primary', 'md', 'mt-4')}>
            去检测页
          </Link>
        </Card>
      )}

      <SampleGallery
        open={galleryOpen}
        onClose={() => setGalleryOpen(false)}
        onSelect={selectSample}
      />
    </div>
  )
}
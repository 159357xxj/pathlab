// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-26，R6B；修改：R6B-fix1 2026-11-28
import {
  ArrowRight,
  ChevronDown,
  ImageOff,
  Info,
  LoaderCircle,
  TriangleAlert,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { CANVAS_COLORS, STATUS_CANVAS_COLORS } from '../../config/canvas'
import { ERROR_CASE_CARD_IDS } from '../../content/errorCaseTypes'
import { getKnowledgeCard } from '../../content/knowledgeCards'
import type { LessonContent } from '../../content/lessonSchema'
import { fillLessonText } from '../../content/lessons'
import type { Sample, SampleIndexEntry } from '../../content/schema'
import { loadSample, loadSampleIndex, sampleImageSrc } from '../../lib/samples'
import { cn } from '../../lib/cn'
import { Button, DemoTag } from '../ui'

interface ErrorCaseSectionProps {
  copy: LessonContent['sections']['errors']
}

const CARD_ANCHOR_LABEL = '去教学页看详细讲解'

function ErrorCaseThumbnail({ sample }: { sample: Sample }) {
  return (
    <div
      className="relative overflow-hidden rounded-control border border-line bg-panel"
      style={{ aspectRatio: `${sample.width} / ${sample.height}` }}
    >
      <img
        src={sampleImageSrc(sample.image)}
        alt={`${sample.title}：AI 检测框和标准答案框`}
        className="size-full object-contain"
        loading="lazy"
      />
      <svg
        viewBox={`0 0 ${sample.width} ${sample.height}`}
        className="absolute inset-0 size-full"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
      >
        {sample.polygons.map((polygon, polygonIndex) => (
          <polygon
            key={`error-polygon-${polygonIndex}`}
            points={polygon.map(([x, y]) => `${x},${y}`).join(' ')}
            fill={CANVAS_COLORS.polygonFill}
            stroke={CANVAS_COLORS.brand}
            strokeWidth="3"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {sample.detections.map((detection) => {
          const [x1, y1, x2, y2] = detection.box
          return (
            <rect
              key={`error-box-${detection.id}`}
              x={Math.min(x1, x2)}
              y={Math.min(y1, y2)}
              width={Math.abs(x2 - x1)}
              height={Math.abs(y2 - y1)}
              fill="none"
              stroke={STATUS_CANVAS_COLORS[detection.status]}
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
            />
          )
        })}
        {sample.groundTruth.map((truth) => {
          const [x1, y1, x2, y2] = truth.box
          return (
            <rect
              key={`error-truth-${truth.id}`}
              x={Math.min(x1, x2)}
              y={Math.min(y1, y2)}
              width={Math.abs(x2 - x1)}
              height={Math.abs(y2 - y1)}
              fill="none"
              stroke={CANVAS_COLORS.text}
              strokeWidth="2"
              strokeDasharray="7 5"
              vectorEffect="non-scaling-stroke"
            />
          )
        })}
      </svg>
      {sample.placeholder ? (
        <DemoTag
          text="教学示意 · 占位示例"
          className="absolute left-2 top-2 shadow-card"
        />
      ) : null}
    </div>
  )
}

function InlineKnowledgeEntry({
  caseId,
  cardId,
  expanded,
  onToggle,
}: {
  caseId: string
  cardId: string
  expanded: boolean
  onToggle: () => void
}) {
  const card = getKnowledgeCard(cardId)
  if (!card) {
    return null
  }
  const isError = card.kind === 'error'

  return (
    <div
      className="rounded-control border border-line bg-panel/60 p-3"
      data-testid={`error-case-card-${caseId}-${cardId}`}
    >
      <button
        type="button"
        aria-expanded={expanded}
        data-testid={`error-case-card-toggle-${caseId}-${cardId}`}
        onClick={onToggle}
        className="flex w-full items-center gap-2 rounded-control text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        <span
          className={cn(
            'size-2 shrink-0 rounded-pill',
            isError ? 'bg-suspected' : 'bg-info',
          )}
          aria-hidden="true"
        />
        <span className="min-w-0 flex-1 text-sm font-semibold text-primary">
          {card.title}
        </span>
        <ChevronDown
          className={cn(
            'size-4 shrink-0 text-muted transition-transform duration-150',
            expanded && 'rotate-180',
          )}
          aria-hidden="true"
        />
      </button>
      <p className="mt-1 text-sm leading-relaxed text-secondary">{card.oneLiner}</p>
      {expanded ? (
        <div className="mt-1" data-testid={`error-case-card-detail-${caseId}-${cardId}`}>
          <p className="text-sm leading-relaxed text-secondary">{card.detail}</p>
          <Link
            to={`/learn${card.learnAnchor}`}
            className="mt-1 inline-flex items-center gap-1 text-sm font-medium text-brand-ink hover:underline"
          >
            {CARD_ANCHOR_LABEL}
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      ) : null}
    </div>
  )
}

export function ErrorCaseSection({ copy }: ErrorCaseSectionProps) {
  const [entries, setEntries] = useState<SampleIndexEntry[] | null>(null)
  const [samples, setSamples] = useState<Record<string, Sample>>({})
  const [failedIds, setFailedIds] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  // 展开状态按“案例实例 + 卡片”记录：多个案例可能是同一种错误类型，只展开被点的那一张。
  const [expandedEntry, setExpandedEntry] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    const load = async () => {
      const index = await loadSampleIndex()
      const withCase = index.filter((entry) => entry.errorCase !== null)
      const loaded = await Promise.all(
        withCase.map(async (entry) => {
          try {
            return [entry.id, await loadSample(entry.id)] as const
          } catch {
            return [entry.id, null] as const
          }
        }),
      )
      if (!active) {
        return
      }
      const nextSamples: Record<string, Sample> = {}
      const failures: string[] = []
      for (const [id, sample] of loaded) {
        if (sample) {
          nextSamples[id] = sample
        } else {
          failures.push(id)
        }
      }
      setEntries(withCase)
      setSamples(nextSamples)
      setFailedIds(failures)
    }
    void load().catch((reason: unknown) => {
      if (active) {
        setError(reason instanceof Error ? reason.message : copy.loadFailed)
      }
    })
    return () => {
      active = false
    }
  }, [attempt, copy.loadFailed])

  const loading = entries === null && error === null
  const withCase = entries ?? []
  const allPlaceholder = withCase.length > 0 && withCase.every((entry) => entry.placeholder)
  const caseCount = (type: string) =>
    withCase.filter((entry) => entry.errorCase === type).length

  return (
    <div data-testid="error-case-section">
      <p className="mb-4 rounded-control bg-panel px-3 py-2 text-sm leading-relaxed text-secondary">
        {copy.intro}
      </p>

      {loading ? (
        <p className="flex items-center gap-2 rounded-control bg-panel px-4 py-8 text-sm text-secondary">
          <LoaderCircle className="size-4 animate-spin text-brand-ink" aria-hidden="true" />
          正在读取错误案例…
        </p>
      ) : error ? (
        <div className="rounded-control border border-line bg-panel px-4 py-6">
          <p className="flex items-start gap-2 text-sm font-semibold text-primary">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-suspected" aria-hidden="true" />
            {copy.loadFailed}
          </p>
          <p className="mt-1 text-sm leading-relaxed text-secondary">{error}</p>
          <Button
            variant="secondary"
            className="mt-3"
            onClick={() => {
              setError(null)
              setAttempt((value) => value + 1)
            }}
          >
            {copy.retry}
          </Button>
        </div>
      ) : withCase.length === 0 ? (
        <p
          className="rounded-control border border-line bg-panel px-4 py-8 text-center text-sm leading-relaxed text-secondary"
          data-testid="error-case-empty"
        >
          {copy.emptyState}
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-lg font-semibold text-primary">{copy.casesTitle}</h3>
            <span className="text-sm text-muted">{copy.casesCaption}</span>
          </div>

          {allPlaceholder ? (
            <div
              className="mt-3 rounded-control border border-info/25 bg-info-soft px-3 py-2"
              data-testid="error-case-placeholder-notice"
            >
              <p className="flex items-center gap-2 text-sm font-semibold text-info-ink">
                <Info className="size-4 shrink-0" aria-hidden="true" />
                {copy.placeholderNotice}
              </p>
              <p className="mt-1 text-sm leading-relaxed text-info-ink">
                {copy.placeholderDetail}
              </p>
            </div>
          ) : null}

          <ul className="mt-3 grid gap-4 sm:grid-cols-2" data-testid="error-case-list">
            {withCase.map((entry) => {
              const sample = samples[entry.id]
              const typeCopy = copy.errorTypes.find((item) => item.type === entry.errorCase)
              const cardId = entry.errorCase
                ? ERROR_CASE_CARD_IDS[entry.errorCase]
                : null
              return (
                <li
                  key={entry.id}
                  data-testid={`error-case-${entry.id}`}
                  data-error-case={entry.errorCase}
                  className="flex flex-col rounded-card border border-line bg-surface p-4"
                >
                  {sample ? (
                    <ErrorCaseThumbnail sample={sample} />
                  ) : (
                    <div className="flex aspect-[4/3] items-center justify-center gap-2 rounded-control border border-line bg-panel text-sm text-secondary">
                      <ImageOff className="size-4" aria-hidden="true" />
                      {failedIds.includes(entry.id) ? copy.loadFailed : copy.thumbnailNote}
                    </div>
                  )}

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-pill bg-suspected-soft px-2.5 py-1 text-sm font-medium text-suspected-ink">
                      <TriangleAlert className="size-3.5" aria-hidden="true" />
                      {copy.typeLabel}：{typeCopy?.label ?? entry.errorCase}
                    </span>
                    {entry.placeholder ? (
                      <span className="rounded-pill bg-panel px-2.5 py-1 text-sm text-secondary">
                        占位示例
                      </span>
                    ) : null}
                  </div>

                  <p className="mt-2 text-base font-semibold text-primary">
                    {entry.title}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-secondary">
                    <span className="font-medium text-primary">{copy.reasonLabel}：</span>
                    {sample?.errorExplanation ?? entry.description}
                  </p>
                  <p className="mt-1 text-sm text-muted">{copy.legend}</p>

                  {cardId ? (
                    <div className="mt-3">
                      <p className="mb-1 text-sm font-medium text-secondary">
                        {copy.cardLabel}
                      </p>
                      <InlineKnowledgeEntry
                        caseId={entry.id}
                        cardId={cardId}
                        expanded={expandedEntry === `${entry.id}:${cardId}`}
                        onToggle={() =>
                          setExpandedEntry((current) =>
                            current === `${entry.id}:${cardId}`
                              ? null
                              : `${entry.id}:${cardId}`,
                          )
                        }
                      />
                    </div>
                  ) : null}

                  <div className="mt-auto pt-3">
                    <Link
                      to={`/detect?sample=${entry.id}`}
                      data-testid={`error-case-open-${entry.id}`}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-control border border-line bg-surface px-3 text-sm font-medium text-primary transition-colors duration-150 hover:bg-surface-hover"
                    >
                      {copy.openInDetect}
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </Link>
                  </div>
                </li>
              )
            })}
          </ul>
        </>
      )}

      <div className="mt-5 rounded-card border border-line bg-surface p-4">
        <h3 className="text-lg font-semibold text-primary">{copy.typesTitle}</h3>
        <p className="mt-1 text-sm leading-relaxed text-secondary">
          {copy.typeEmptyHint}
        </p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2" data-testid="error-type-list">
          {copy.errorTypes.map((item) => {
            const count = caseCount(item.type)
            const hasCase = count > 0
            return (
              <li
                key={item.type}
                data-testid={`error-type-${item.type}`}
                data-has-case={hasCase ? 'true' : 'false'}
                className={cn(
                  'rounded-control border px-3 py-2',
                  hasCase
                    ? 'border-suspected/25 bg-suspected-soft'
                    : 'border-line bg-panel/60 opacity-70',
                )}
              >
                <p className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={cn(
                      'text-sm font-semibold',
                      hasCase ? 'text-suspected-ink' : 'text-muted',
                    )}
                  >
                    {item.label}
                  </span>
                  <span className="text-sm text-secondary">
                    {hasCase ? fillLessonText(copy.caseCount, { count }) : copy.noCase}
                  </span>
                </p>
                <p
                  className={cn(
                    'mt-1 text-sm leading-relaxed',
                    hasCase ? 'text-secondary' : 'text-muted',
                  )}
                >
                  {item.oneLiner}
                </p>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
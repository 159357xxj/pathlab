// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-26，R6A；修改：R6A-fix1 2026-11-26
import { Eye, EyeOff, SlidersHorizontal } from 'lucide-react'

import { CONF_FLOOR, MAX_DISPLAY_THRESHOLD } from '../../config/detection'
import type { LessonContent } from '../../content/lessonSchema'
import { detectionSourceKind } from '../../lib/detectionSource'
import { cn } from '../../lib/cn'
import { useCaseStore } from '../../store/caseStore'
import { DetectionSourceTag } from './DetectionSourceTag'

interface ThresholdLabProps {
  copy: LessonContent['sections']['threshold']
}

const TIP_VALUES = [CONF_FLOOR, 0.8] as const

export function ThresholdLab({ copy }: ThresholdLabProps) {
  const detections = useCaseStore((state) => state.detections) ?? []
  const sample = useCaseStore((state) => state.sample)
  const source = useCaseStore((state) => state.source)
  const threshold = useCaseStore((state) => state.threshold)
  const setThreshold = useCaseStore((state) => state.setThreshold)
  const sourceKind = detectionSourceKind(source, sample)
  const isPlaceholder = sourceKind === 'placeholder'
  const barsLabel = isPlaceholder
    ? copy.barsPlaceholder
    : sourceKind === 'stored'
      ? copy.barsStored
      : copy.barsReal

  const sorted = detections.slice().sort((first, second) => {
    if (second.confidence !== first.confidence) {
      return second.confidence - first.confidence
    }
    return first.id.localeCompare(second.id)
  })
  const kept = detections.filter((target) => target.confidence >= threshold).length
  const hidden = detections.length - kept
  const countAt = (value: number) =>
    detections.filter((target) => target.confidence >= value).length

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
      <div className="rounded-card border border-line bg-surface p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-secondary">{copy.title}</p>
            <p
              className="mt-1 text-3xl font-bold text-primary"
              data-testid="learn-threshold-value"
            >
              {threshold.toFixed(2)}
            </p>
          </div>
          <span className="grid size-10 place-items-center rounded-control bg-brand-soft text-brand-ink">
            <SlidersHorizontal className="size-5" aria-hidden="true" />
          </span>
        </div>

        <label className="mt-5 block">
          <span className="sr-only">{copy.title}</span>
          <input
            type="range"
            min={CONF_FLOOR}
            max={MAX_DISPLAY_THRESHOLD}
            step={0.01}
            value={threshold}
            aria-label={copy.title}
            data-testid="learn-threshold-slider"
            onChange={(event) => setThreshold(Number(event.target.value))}
            className="range-brand h-3 w-full cursor-pointer"
          />
          <span className="mt-2 flex justify-between text-sm text-muted">
            <span>{CONF_FLOOR.toFixed(2)}</span>
            <span>0.25</span>
            <span>0.50</span>
            <span>0.75</span>
            <span>{MAX_DISPLAY_THRESHOLD.toFixed(2)}</span>
          </span>
        </label>

        <div className="mt-5 grid grid-cols-2 gap-2">
          <div className="rounded-control border border-clear/25 bg-clear-soft px-3 py-2">
            <p className="flex items-center gap-1.5 text-sm text-clear-ink">
              <Eye className="size-4" aria-hidden="true" />
              {copy.kept}
            </p>
            <p className="mt-0.5 text-xl font-bold text-primary">
              <span data-testid="threshold-kept">{kept}</span>
              <span className="ml-1 text-sm font-normal text-secondary">{copy.unit}</span>
            </p>
          </div>
          <div className="rounded-control border border-line bg-panel px-3 py-2">
            <p className="flex items-center gap-1.5 text-sm text-secondary">
              <EyeOff className="size-4" aria-hidden="true" />
              {copy.hidden}
            </p>
            <p className="mt-0.5 text-xl font-bold text-primary">
              <span data-testid="threshold-hidden">{hidden}</span>
              <span className="ml-1 text-sm font-normal text-secondary">{copy.unit}</span>
            </p>
          </div>
        </div>

        <div className="mt-4 rounded-control border border-info/25 bg-info-soft px-3 py-2">
          <p className="text-sm font-medium leading-relaxed text-info-ink">
            {copy.fixedNote}
          </p>
        </div>

        <div className="mt-5">
          <p className="text-sm font-semibold text-primary">{copy.tryTitle}</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {copy.tryTips.map((tip, tipIndex) => {
              const value = TIP_VALUES[tipIndex]
              const active = Math.abs(threshold - value) < 0.001
              return (
                <button
                  key={tip.label}
                  type="button"
                  data-testid={`threshold-tip-${tipIndex + 1}`}
                  onClick={() => setThreshold(value)}
                  className={cn(
                    'rounded-control border p-3 text-left transition-colors duration-150',
                    active
                      ? 'border-brand bg-brand-soft text-primary'
                      : 'border-line bg-surface text-secondary hover:bg-surface-hover',
                  )}
                >
                  <span className="text-sm font-semibold text-brand-ink">{tip.label}</span>
                  <span className="mt-1 block text-sm leading-relaxed">{tip.text}</span>
                  <span className="mt-1 block text-sm text-muted">
                    {copy.kept} {countAt(value)} {copy.unit}
                  </span>
                </button>
              )
            })}
          </div>
          <p className="mt-2 text-sm text-secondary">{copy.noChangeNote}</p>
        </div>
      </div>

      <div className="rounded-card border border-line bg-surface p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-lg font-semibold text-primary">{copy.barsTitle}</h3>
          <span className="text-sm text-muted">{copy.thresholdMark}</span>
        </div>
        <DetectionSourceTag
          kind={sourceKind}
          text={barsLabel}
          className="mt-2 inline-flex"
        />
        <p className="mt-2 text-sm leading-relaxed text-secondary">{copy.barsCaption}</p>
        {isPlaceholder ? (
          <p
            data-testid="threshold-source-note"
            className="mt-2 rounded-control bg-info-soft px-3 py-2 text-sm leading-relaxed text-info-ink"
          >
            {copy.placeholderNote}
          </p>
        ) : null}

        {sorted.length === 0 ? (
          <p className="mt-8 rounded-control bg-panel px-4 py-6 text-center text-sm text-secondary">
            {copy.empty}
          </p>
        ) : (
          <div className="mt-5">
            <div className="flex gap-3">
              <div className="w-[104px] shrink-0 space-y-2">
                {sorted.map((target) => {
                  const isKept = target.confidence >= threshold
                  return (
                    <div
                      key={`label-${target.id}`}
                      className={cn(
                        'flex h-8 items-center truncate text-sm',
                        isKept ? 'font-medium text-primary' : 'text-muted',
                      )}
                      title={`${target.label_zh} ${Math.round(target.confidence * 100)}%`}
                    >
                      {target.label_zh}
                    </div>
                  )
                })}
              </div>
              <div className="relative min-w-0 flex-1">
                <div
                  aria-hidden="true"
                  data-testid="threshold-line"
                  className="pointer-events-none absolute inset-y-[-4px] border-l-2 border-brand-ink"
                  style={{ left: `${threshold * 100}%` }}
                >
                  <span className="absolute -left-2 -top-1 size-3 rounded-pill border-2 border-surface bg-brand-ink" />
                </div>
                <div className="space-y-2">
                  {sorted.map((target) => {
                    const isKept = target.confidence >= threshold
                    return (
                      <div
                        key={`bar-${target.id}`}
                        data-testid={`threshold-bar-${target.id}`}
                        data-kept={isKept ? 'true' : 'false'}
                        className="relative flex h-8 items-center"
                      >
                        <div className="absolute inset-x-0 h-4 overflow-hidden rounded-pill bg-panel">
                          <div
                            className={cn(
                              'h-full rounded-pill transition-[width] duration-150',
                              isKept ? 'bg-brand' : 'bg-undetermined/55',
                            )}
                            style={{ width: `${Math.max(2, target.confidence * 100)}%` }}
                          />
                        </div>
                        <span
                          className={cn(
                            'relative ml-2 rounded-pill bg-surface/90 px-1.5 text-sm tabular-nums shadow-card',
                            isKept ? 'font-medium text-primary' : 'text-muted',
                          )}
                          style={{
                            marginLeft: `min(calc(${target.confidence * 100}% + 6px), calc(100% - 44px))`,
                          }}
                        >
                          {Math.round(target.confidence * 100)}%
                        </span>
                      </div>
                    )
                  })}
                </div>
                <div className="mt-2 flex justify-between text-sm text-muted">
                  <span>0</span>
                  <span>0.5</span>
                  <span>1.0</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-26，R6A；修改：R6A-fix1 2026-11-26
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Focus,
  MousePointerClick,
  X,
} from 'lucide-react'
import { useState } from 'react'

import { DEFAULT_DISPLAY_THRESHOLD, CONF_FLOOR, MAX_DISPLAY_THRESHOLD } from '../../config/detection'
import { fillLessonText } from '../../content/lessons'
import type { LessonContent } from '../../content/lessonSchema'
import { detectionSourceKind } from '../../lib/detectionSource'
import { cn } from '../../lib/cn'
import { OCCUPANCY_LABELS, OCCUPANCY_STATUSES } from '../../lib/status'
import { useLiveDetections } from '../../lib/useLiveDetections'
import { useCaseStore } from '../../store/caseStore'
import { DetectionSourceTag } from './DetectionSourceTag'
import { OutputTag } from './OutputTag'
import { EdgeFilterDemo } from './EdgeFilterDemo'
import { LearnStage } from './LearnStage'
import { ScalingDiagram } from './ScalingDiagram'
import { Slider } from '../ui'

interface StepWalkthroughProps {
  imageUrl: string
  imageWidth: number
  imageHeight: number
  imageName: string
  copy: LessonContent['sections']['steps']
}

function StepCallout({ children }: { children: string }) {
  return (
    <p className="mt-4 rounded-control border border-line bg-panel px-3 py-2 text-sm leading-relaxed text-secondary">
      {children}
    </p>
  )
}

function CandidateInfoCard({
  copy,
  target,
  onClose,
}: {
  copy: LessonContent['sections']['steps']
  target: NonNullable<ReturnType<typeof useLiveDetections>>[number]
  onClose: () => void
}) {
  const [x1, y1, x2, y2] = target.box
  return (
    <aside
      role="status"
      data-testid="box-info-card"
      className="absolute right-3 top-3 z-20 w-[260px] max-w-[calc(100%-1.5rem)] rounded-card border border-line bg-surface p-4 shadow-pop"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-primary">{copy.boxInfoTitle}</p>
          <p className="mt-0.5 text-sm text-secondary">
            {target.label_zh} · {Math.round(target.confidence * 100)}%
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={copy.boxInfoClose}
          className="grid size-7 shrink-0 place-items-center rounded-control text-muted hover:bg-panel hover:text-primary"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
      <dl className="mt-3 space-y-2 text-sm">
        <div>
          <dt className="text-muted">{copy.boxInfoBox}</dt>
          <dd className="font-medium text-primary">
            ({Math.round(x1)}, {Math.round(y1)}) → ({Math.round(x2)}, {Math.round(y2)})
          </dd>
        </div>
        <div>
          <dt className="text-muted">{copy.boxInfoClass}</dt>
          <dd className="font-medium text-primary">
            {target.label_zh}（{target.class_name}）
          </dd>
        </div>
        <div>
          <dt className="text-muted">{copy.boxInfoConfidence}</dt>
          <dd className="font-medium text-primary">{target.confidence.toFixed(2)}</dd>
        </div>
      </dl>
      {target.confidence < DEFAULT_DISPLAY_THRESHOLD ? (
        <p className="mt-2 rounded-control bg-undetermined-soft px-2 py-1 text-sm text-undetermined-ink">
          {copy.lowConfidenceCandidate}
        </p>
      ) : null}
    </aside>
  )
}

export function StepWalkthrough({
  imageUrl,
  imageWidth,
  imageHeight,
  imageName,
  copy,
}: StepWalkthroughProps) {
  const detections = useLiveDetections() ?? []
  const polygons = useCaseStore((state) => state.polygons)
  const sample = useCaseStore((state) => state.sample)
  const source = useCaseStore((state) => state.source)
  const threshold = useCaseStore((state) => state.threshold)
  const setThreshold = useCaseStore((state) => state.setThreshold)
  const [index, setIndex] = useState(0)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const sourceKind = detectionSourceKind(source, sample)
  const isPlaceholder = sourceKind === 'placeholder'

  const current = copy.steps[index]
  const selected = detections.find((target) => target.id === selectedId) ?? null
  const visible = detections.filter((target) => target.confidence >= threshold)
  const lowCount = detections.filter(
    (target) => target.confidence < DEFAULT_DISPLAY_THRESHOLD,
  ).length
  const kept = visible.length
  const hidden = detections.length - kept
  const imageAlt = `当前案例图片：${imageName}`
  const candidateNote = isPlaceholder
    ? copy.placeholderOutputNote
    : lowCount > 0
      ? copy.realOutputNote
      : copy.realOutputNoLowNote
  const resultLabel = isPlaceholder
    ? copy.resultPlaceholder
    : sourceKind === 'stored'
      ? copy.resultStored
      : copy.resultReal
  const candidateCount = fillLessonText(copy.candidateCount, {
    total: detections.length,
    low: lowCount,
  })
  const statusCounts = OCCUPANCY_STATUSES.map((status) => ({
    status,
    count: visible.filter((target) => target.status === status).length,
  }))

  const goTo = (next: number) => {
    setIndex(next)
    setSelectedId(null)
  }

  return (
    <div>
      <ol
        className="flex gap-1 overflow-x-auto pb-1"
        aria-label="分步讲解步骤"
        data-testid="learn-stepper"
      >
        {copy.stepTitles.map((title, stepIndex) => {
          const active = stepIndex === index
          const done = stepIndex < index
          return (
            <li key={title} className="min-w-[104px] flex-1">
              <button
                type="button"
                onClick={() => goTo(stepIndex)}
                aria-current={active ? 'step' : undefined}
                data-testid={`learn-step-tab-${stepIndex + 1}`}
                className={cn(
                  'flex min-h-12 w-full items-center gap-2 rounded-control border px-2.5 py-2 text-left transition-colors duration-150',
                  active
                    ? 'border-brand bg-brand-soft text-primary'
                    : 'border-line bg-surface text-secondary hover:bg-surface-hover',
                )}
              >
                <span
                  className={cn(
                    'grid size-7 shrink-0 place-items-center rounded-pill text-sm font-semibold',
                    active && 'bg-brand text-primary',
                    done && 'bg-clear-soft text-clear-ink',
                    !active && !done && 'bg-panel text-muted',
                  )}
                >
                  {done ? <Check className="size-4" aria-hidden="true" /> : stepIndex + 1}
                </span>
                <span className="text-sm font-medium whitespace-nowrap">{title}</span>
              </button>
            </li>
          )
        })}
      </ol>

      <div
        key={index}
        className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(280px,0.65fr)]"
        data-testid={`learn-step-panel-${index + 1}`}
      >
        <div className="min-w-0">
          {index === 0 && (
            <ScalingDiagram
              imageUrl={imageUrl}
              imageWidth={imageWidth}
              imageHeight={imageHeight}
              imageAlt={imageAlt}
              copy={copy}
            />
          )}
          {index === 1 && (
            <EdgeFilterDemo
              imageUrl={imageUrl}
              imageAlt={imageAlt}
              title={copy.edgeDemoTitle}
              footer={copy.edgeFooter}
            />
          )}
          {index === 2 && (
            <LearnStage
              imageUrl={imageUrl}
              imageWidth={imageWidth}
              imageHeight={imageHeight}
              imageAlt={imageAlt}
              polygons={polygons}
              detections={detections}
              mode="candidate"
              threshold={threshold}
              selectedId={selectedId}
              onSelectBox={setSelectedId}
              className="h-[430px]"
              testId="learn-stage-candidates"
              header={
                <>
                  <DetectionSourceTag kind={sourceKind} />
                  <span className="ml-auto rounded-pill bg-panel px-3 py-1 text-sm font-medium text-secondary">
                    {candidateCount}
                  </span>
                </>
              }
              overlay={
                selected ? (
                  <CandidateInfoCard
                    copy={copy}
                    target={selected}
                    onClose={() => setSelectedId(null)}
                  />
                ) : null
              }
            />
          )}
          {index === 3 && (
            <LearnStage
              imageUrl={imageUrl}
              imageWidth={imageWidth}
              imageHeight={imageHeight}
              imageAlt={imageAlt}
              polygons={polygons}
              detections={detections}
              mode="threshold"
              threshold={threshold}
              className="h-[430px]"
              testId="learn-stage-threshold-step"
              header={
                <>
                  <DetectionSourceTag kind={sourceKind} />
                  <span className="ml-auto rounded-pill bg-panel px-3 py-1 text-sm font-medium text-secondary">
                    {copy.step4Kept} {kept} · {copy.step4Hidden} {hidden}
                  </span>
                </>
              }
            />
          )}
          {index === 4 && (
            <LearnStage
              imageUrl={imageUrl}
              imageWidth={imageWidth}
              imageHeight={imageHeight}
              imageAlt={imageAlt}
              polygons={polygons}
              detections={visible}
              mode="occupancy"
              threshold={threshold}
              showGroundPoints
              className="h-[430px]"
              testId="learn-stage-results"
              header={<DetectionSourceTag kind={sourceKind} />}
            />
          )}
        </div>

        <div className="min-w-0">
          <div className="rounded-card border border-line bg-surface p-4">
            <div className="flex items-center gap-2">
              <span className="grid size-7 shrink-0 place-items-center rounded-pill bg-brand-soft text-sm font-bold text-brand-ink">
                {index + 1}
              </span>
              <h3 className="text-lg font-semibold text-primary">{current.title}</h3>
            </div>
            <p className="mt-3 font-medium leading-relaxed text-primary">{current.lead}</p>
            <p className="mt-2 text-sm leading-relaxed text-secondary">{current.body}</p>
            <StepCallout>{current.hint}</StepCallout>

            {index === 0 ? (
              <p className="mt-3 text-sm leading-relaxed text-secondary">{copy.scalingNote}</p>
            ) : null}

            {index === 1 ? (
              <div className="mt-3 rounded-control border border-info/25 bg-info-soft px-3 py-2">
                <p className="flex items-start gap-2 text-sm font-medium leading-relaxed text-info-ink">
                  <Focus className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  {copy.edgeDisclaimer}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-secondary">{copy.edgeNote}</p>
              </div>
            ) : null}

            {index === 2 ? (
              <>
                <div className="mt-4 space-y-2">
                  {copy.concepts.map((concept) => (
                    <div
                      key={concept.term}
                      className="rounded-control border border-line bg-panel/60 px-3 py-2"
                    >
                      <p className="text-sm font-semibold text-primary">
                        {concept.term}
                        <span className="ml-1 font-normal text-muted">{concept.english}</span>
                      </p>
                      <p className="mt-1 text-sm leading-relaxed text-secondary">
                        {concept.text}
                      </p>
                    </div>
                  ))}
                </div>
                <p className="mt-3 flex items-center gap-2 rounded-control bg-brand-soft/60 px-3 py-2 text-sm font-medium text-brand-ink">
                  <MousePointerClick className="size-4 shrink-0" aria-hidden="true" />
                  {copy.clickBoxHint}
                </p>
                {detections.length === 0 ? (
                  <p className="mt-3 rounded-control bg-panel px-3 py-2 text-sm leading-relaxed text-secondary">
                    {copy.noDetections}
                  </p>
                ) : null}
                <p
                  data-testid="source-note"
                  data-source={sourceKind}
                  className={cn(
                    'mt-3 text-sm font-medium leading-relaxed',
                    isPlaceholder ? 'text-info-ink' : 'text-clear-ink',
                  )}
                >
                  {candidateNote}
                </p>
              </>
            ) : null}

            {index === 3 ? (
              <div className="mt-4">
                <Slider
                  label={copy.thresholdSliderLabel}
                  value={threshold}
                  min={CONF_FLOOR}
                  max={MAX_DISPLAY_THRESHOLD}
                  step={0.01}
                  onChange={setThreshold}
                  help={copy.thresholdLayerText}
                />
                <div className="mt-3 flex flex-wrap gap-2" data-testid="step-threshold-counts">
                  <span className="rounded-pill bg-clear-soft px-3 py-1 text-sm font-medium text-clear-ink">
                    {copy.step4Kept} {kept}
                  </span>
                  <span className="rounded-pill bg-undetermined-soft px-3 py-1 text-sm font-medium text-undetermined-ink">
                    {copy.step4Hidden} {hidden}
                  </span>
                </div>
                {isPlaceholder ? (
                  <p
                    data-testid="placeholder-filter-note"
                    className="mt-3 rounded-control bg-info-soft px-3 py-2 text-sm leading-relaxed text-info-ink"
                  >
                    {copy.placeholderFilterNote}
                  </p>
                ) : null}
                <div className="mt-4 space-y-2">
                  <div className="rounded-control border border-line bg-panel/60 px-3 py-2">
                    <p className="text-sm font-semibold text-primary">{copy.nmsTitle}</p>
                    <p className="mt-1 text-sm leading-relaxed text-secondary">
                      {copy.nmsText}
                    </p>
                  </div>
                  <div className="rounded-control border border-line bg-panel/60 px-3 py-2">
                    <p className="text-sm font-semibold text-primary">
                      {copy.thresholdLayerTitle}
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-secondary">
                      {copy.thresholdLayerText}
                    </p>
                  </div>
                  <a
                    href="#iou"
                    className="inline-flex text-sm font-medium text-brand-ink hover:underline"
                  >
                    {copy.iouLink}
                  </a>
                </div>
              </div>
            ) : null}

            {index === 4 ? (
              <div className="mt-4">
                <div className="flex flex-wrap gap-2">
                  <DetectionSourceTag kind={sourceKind} text={resultLabel} />
                  <OutputTag tone="rule" text={copy.resultRule} />
                </div>
                {visible.length === 0 ? (
                  <p className="mt-3 rounded-control bg-panel px-3 py-2 text-sm text-secondary">
                    {copy.resultEmpty}
                  </p>
                ) : (
                  <div className="mt-3 grid grid-cols-2 gap-2" data-testid="result-status-counts">
                    {statusCounts.map(({ status, count }) => (
                      <div
                        key={status}
                        className="rounded-control border border-line bg-panel/60 px-2.5 py-2"
                      >
                        <p className="text-sm text-secondary">{OCCUPANCY_LABELS[status]}</p>
                        <p className="mt-0.5 text-lg font-semibold text-primary">{count}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : null}
          </div>

          <div className="mt-4 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => goTo(index - 1)}
              disabled={index === 0}
              className="inline-flex min-h-10 items-center gap-1 rounded-control border border-line bg-surface px-3 text-sm font-medium text-primary hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
              上一步
            </button>
            <span className="text-sm text-muted">
              {index + 1} / {copy.steps.length}
            </span>
            <button
              type="button"
              onClick={() => goTo(index + 1)}
              disabled={index === copy.steps.length - 1}
              className="inline-flex min-h-10 items-center gap-1 rounded-control border border-line bg-surface px-3 text-sm font-medium text-primary hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-45"
            >
              下一步
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-26，R6A
import { MapPin, RotateCcw, TriangleAlert } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'

import { CANVAS_COLORS } from '../../config/canvas'
import type { LessonContent } from '../../content/lessonSchema'
import { polygonArea, polygonSelfIntersects } from '../../lib/geometry'
import { judgeOccupancy, pointInPolygons } from '../../lib/occupancy'
import { useCaseStore } from '../../store/caseStore'
import type { TrackPolygon } from '../../store/caseStore'
import { DemoTag, StatusBadge } from '../ui'
import { LearnStage } from './LearnStage'
import { OutputTag } from './OutputTag'

interface PolygonDemoProps {
  imageUrl: string
  imageWidth: number
  imageHeight: number
  imageName: string
  copy: LessonContent['sections']['polygon']
}

function clonePolygons(polygons: readonly TrackPolygon[]): TrackPolygon[] {
  return polygons.map((polygon) => ({
    id: polygon.id,
    points: polygon.points.map((point) => ({ ...point })),
  }))
}

function PerspectiveDiagram({
  copy,
}: {
  copy: LessonContent['sections']['polygon']
}) {
  return (
    <div
      className="relative overflow-hidden rounded-card border border-line bg-panel p-4 pt-14"
      data-testid="perspective-demo"
    >
      <DemoTag className="absolute left-4 top-4 z-10" />
      <svg
        viewBox="0 0 640 300"
        role="img"
        aria-label={copy.diagramCaption}
        className="mx-auto block h-auto w-full max-w-[640px]"
      >
        <rect width="640" height="300" rx="12" fill={CANVAS_COLORS.surface2} />
        <polygon
          points="175,285 440,285 365,120 275,120"
          fill={CANVAS_COLORS.polygonFill}
          stroke={CANVAS_COLORS.brand}
          strokeWidth="3"
        />
        {[150, 180, 210, 240].map((y) => (
          <line
            key={`path-h-${y}`}
            x1={268 - (y - 120) * 0.55}
            y1={y}
            x2={372 + (y - 120) * 1.05}
            y2={y}
            stroke={CANVAS_COLORS.brandInk}
            strokeOpacity="0.32"
            strokeWidth="2"
          />
        ))}
        <text
          x="235"
          y="266"
          fill={CANVAS_COLORS.brandInk}
          fontSize="18"
          fontWeight="600"
        >
          {copy.diagramLabels.blindPath}
        </text>

        <rect
          x="326"
          y="132"
          width="104"
          height="116"
          rx="3"
          fill={CANVAS_COLORS.surface}
          fillOpacity="0.18"
          stroke={CANVAS_COLORS.info}
          strokeWidth="3"
          strokeDasharray="9 7"
        />
        <path
          d="M350 215 L378 160 L406 215 Z"
          fill={CANVAS_COLORS.text}
          fillOpacity="0.72"
        />
        <circle
          cx="378"
          cy="248"
          r="7"
          fill={CANVAS_COLORS.suspected}
          stroke={CANVAS_COLORS.surface}
          strokeWidth="3"
        />
        <line
          x1="378"
          y1="248"
          x2="348"
          y2="262"
          stroke={CANVAS_COLORS.suspected}
          strokeWidth="3"
          strokeDasharray="6 5"
        />
        <circle
          cx="348"
          cy="262"
          r="6"
          fill={CANVAS_COLORS.clear}
          stroke={CANVAS_COLORS.surface}
          strokeWidth="3"
        />
        <text x="335" y="122" fill={CANVAS_COLORS.info} fontSize="17" fontWeight="600">
          {copy.diagramLabels.box}
        </text>
        <text
          x="401"
          y="253"
          fill={CANVAS_COLORS.suspected}
          fontSize="16"
          fontWeight="600"
        >
          {copy.diagramLabels.ground}
        </text>
        <text
          x="140"
          y="282"
          fill={CANVAS_COLORS.clear}
          fontSize="16"
          fontWeight="600"
        >
          {copy.diagramLabels.truePoint}
        </text>
        <text x="470" y="150" fill={CANVAS_COLORS.text} fontSize="16">
          {copy.diagramLabels.perspective}
        </text>
        <path
          d="M470 161 C458 152 451 145 449 136"
          fill="none"
          stroke={CANVAS_COLORS.text}
          strokeOpacity="0.5"
          strokeWidth="2"
        />
        <text x="413" y="102" fill={CANVAS_COLORS.text} fillOpacity="0.7" fontSize="15">
          {copy.diagramLabels.floating}
        </text>
      </svg>
      <p className="mt-2 text-sm leading-relaxed text-secondary">
        {copy.diagramCaption}
      </p>
      <p className="mt-1 text-sm text-muted">{copy.diagramLabels.floating}</p>
    </div>
  )
}

export function PolygonDemo({
  imageUrl,
  imageWidth,
  imageHeight,
  imageName,
  copy,
}: PolygonDemoProps) {
  const storedDetections = useCaseStore((state) => state.detections)
  const sourcePolygons = useCaseStore((state) => state.polygons)
  const threshold = useCaseStore((state) => state.threshold)
  const [initialPolygons] = useState<TrackPolygon[]>(() =>
    clonePolygons(sourcePolygons),
  )
  const polygonsRef = useRef<TrackPolygon[]>(initialPolygons)
  const [polygons, setPolygons] = useState<TrackPolygon[]>(() =>
    clonePolygons(initialPolygons),
  )
  const [warning, setWarning] = useState<string | null>(null)

  const polygonCoordinates = useMemo(
    () =>
      polygons.map((polygon) =>
        polygon.points.map((point) => [point.x, point.y] as [number, number]),
      ),
    [polygons],
  )

  const visibleTargets = useMemo(
    () =>
      (storedDetections ?? [])
        .filter((target) => target.confidence >= threshold)
        .map((target) => {
          const verdict = judgeOccupancy(
            target.box,
            polygonCoordinates,
            target.class_name,
          )
          return {
            ...target,
            status: verdict.status,
            reason: verdict.reason,
            ground_point: verdict.ground_point,
            overlap_ratio: verdict.overlap_ratio,
          }
        }),
    [storedDetections, polygonCoordinates, threshold],
  )

  const moveVertex = (
    polygonId: string,
    index: number,
    point: { x: number; y: number },
  ): boolean => {
    const current = polygonsRef.current
    const polygon = current.find((item) => item.id === polygonId)
    if (!polygon || index < 0 || index >= polygon.points.length) {
      return false
    }
    const points = polygon.points.map((vertex, vertexIndex) =>
      vertexIndex === index ? { ...point } : vertex,
    )
    if (polygonSelfIntersects(points)) {
      setWarning('这个位置会让盲道边线交叉，已保持原位。')
      return false
    }
    if (polygonArea(points) <= 0) {
      setWarning('这个位置会让盲道面积变成 0，已保持原位。')
      return false
    }
    const next = current.map((item) =>
      item.id === polygonId ? { ...item, points } : item,
    )
    polygonsRef.current = next
    setPolygons(next)
    setWarning(null)
    return true
  }

  const restore = () => {
    const restored = clonePolygons(initialPolygons)
    polygonsRef.current = restored
    setPolygons(restored)
    setWarning(null)
  }

  return (
    <div data-testid="polygon-demo">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <p className="flex items-start gap-2 text-sm leading-relaxed text-secondary">
          <MapPin className="mt-0.5 size-4 shrink-0 text-brand-ink" aria-hidden="true" />
          <span>
            <span className="font-medium text-primary">{copy.dragHint}</span>
            <span className="mt-0.5 block text-muted">{copy.localOnlyNote}</span>
          </span>
        </p>
        <button
          type="button"
          onClick={restore}
          data-testid="restore-polygon"
          className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-control border border-line bg-surface px-3 text-sm font-medium text-primary transition-colors hover:bg-surface-hover"
        >
          <RotateCcw className="size-4" aria-hidden="true" />
          {copy.restore}
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(300px,0.7fr)]">
        <div className="min-w-0">
          <LearnStage
            imageUrl={imageUrl}
            imageWidth={imageWidth}
            imageHeight={imageHeight}
            imageAlt={`当前案例图片：${imageName}`}
            polygons={polygons}
            detections={visibleTargets}
            mode="occupancy"
            threshold={threshold}
            showGroundPoints
            onVertexMove={moveVertex}
            className="h-[480px]"
            testId="polygon-stage"
            overlay={
              <div className="absolute left-3 top-3 z-10 flex max-w-[calc(100%-1.5rem)] flex-wrap gap-2">
                <OutputTag text={copy.stageReal} />
                <OutputTag tone="rule" text={copy.stageRule} />
              </div>
            }
          />
        </div>

        <aside
          aria-label={copy.targetsTitle}
          className="min-w-0 rounded-card border border-line bg-surface p-4"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-lg font-semibold text-primary">{copy.targetsTitle}</h3>
            <span className="text-sm text-muted">阈值 {threshold.toFixed(2)}</span>
          </div>
          <p className="mt-1 text-sm leading-relaxed text-secondary">
            {copy.targetsCaption}
          </p>

          {warning ? (
            <p
              role="alert"
              className="mt-3 flex items-start gap-2 rounded-control bg-suspected-soft px-3 py-2 text-sm text-suspected-ink"
            >
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {warning}
            </p>
          ) : null}

          {visibleTargets.length === 0 ? (
            <p className="mt-4 rounded-control bg-panel px-3 py-4 text-sm leading-relaxed text-secondary">
              {copy.targetsEmpty}
            </p>
          ) : (
            <ul className="mt-3 space-y-3" data-testid="polygon-target-list">
              {visibleTargets.map((target) => {
                const inside = pointInPolygons(
                  { x: target.ground_point[0], y: target.ground_point[1] },
                  polygonCoordinates,
                )
                const overlapPercent = Math.round(target.overlap_ratio * 100)
                return (
                  <li
                    key={target.id}
                    data-testid={`polygon-target-${target.id}`}
                    data-status={target.status}
                    data-overlap={overlapPercent}
                    data-ground={inside ? 'inside' : 'outside'}
                    className="rounded-control border border-line bg-panel/55 p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-primary">
                        {target.label_zh}
                        <span className="ml-2 font-normal text-muted">
                          {Math.round(target.confidence * 100)}%
                        </span>
                      </p>
                      <StatusBadge status={target.status} />
                    </div>
                    <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
                      <div>
                        <dt className="text-muted">{copy.groundPoint}</dt>
                        <dd className="font-medium text-primary">
                          {inside ? copy.groundInside : copy.groundOutside}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted">{copy.overlap}</dt>
                        <dd className="font-medium text-primary" data-testid={`overlap-${target.id}`}>
                          {overlapPercent}%
                        </dd>
                      </div>
                    </dl>
                    <p className="mt-2 text-sm leading-relaxed text-secondary">
                      <span className="font-medium text-primary">{copy.reason}：</span>
                      {target.reason}
                    </p>
                  </li>
                )
              })}
            </ul>
          )}
        </aside>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <div className="rounded-card border border-line bg-surface p-5">
          <h3 className="text-lg font-semibold text-primary">{copy.ruleTitle}</h3>
          <ol className="mt-3 space-y-2" data-testid="polygon-rule-steps">
            {copy.ruleSteps.map((step, index) => (
              <li key={step.title} className="flex gap-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-pill bg-brand-soft text-sm font-bold text-brand-ink">
                  {index + 1}
                </span>
                <div>
                  <p className="text-sm font-semibold text-primary">{step.title}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-secondary">
                    {step.body}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <PerspectiveDiagram copy={copy} />
      </div>
    </div>
  )
}
// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-22，R4A；修改：R4A-fix1 2026-11-22；修改：R4A-fix2 2026-11-22
import { X } from 'lucide-react'
import { useMemo, useState } from 'react'

import { IOU_MATCH_THRESHOLD } from '../../config/detection'
import {
  renderSampleIssue,
  sampleIssueLabel,
} from '../../content/sampleErrorContent'
import type { SampleIssueKind } from '../../content/sampleIssues'
import {
  OCCUPIES_LABELS,
  compareSample,
} from '../../lib/compare'
import { useLiveDetections } from '../../lib/useLiveDetections'
import { useCaseStore } from '../../store/caseStore'
import type { CanvasMetrics } from './canvasGeometry'

interface SampleErrorBadgesProps {
  metrics: CanvasMetrics
}

interface Badge {
  key: string
  issues: SampleIssueKind[]
  box: [number, number, number, number]
  label: string
  detail: string
  showAnswerBox: boolean
}

type BadgeCorner = 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left'
type BadgeAnchor =
  | BadgeCorner
  | 'top-center'
  | 'right-center'
  | 'bottom-center'
  | 'left-center'
  | 'center'
  | 'outside-top'
  | 'outside-right'
  | 'outside-bottom'
  | 'outside-left'
  | 'auto'

interface BadgePosition {
  left: number
  top: number
  corner: BadgeAnchor
}

const BADGE_SIZE = 26
/** 顶点手柄的可见/命中半径 + 一点余量。 */
const VERTEX_CLEAR_RADIUS = 12
const CORNER_ORDER: BadgeCorner[] = [
  'top-right',
  'top-left',
  'bottom-right',
  'bottom-left',
]
const FALLBACK_ANCHORS: BadgeAnchor[] = [
  'center',
  'top-center',
  'right-center',
  'bottom-center',
  'left-center',
  'outside-top',
  'outside-right',
  'outside-bottom',
  'outside-left',
]

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max))
}

function unique<T>(items: readonly T[]): T[] {
  return [...new Set(items)]
}

function distance(firstX: number, firstY: number, secondX: number, secondY: number) {
  return Math.hypot(firstX - secondX, firstY - secondY)
}

function minClearance(
  centerX: number,
  centerY: number,
  vertices: ReadonlyArray<{ x: number; y: number }>,
): number {
  if (vertices.length === 0) {
    return Number.POSITIVE_INFINITY
  }
  return Math.min(
    ...vertices.map((vertex) => distance(centerX, centerY, vertex.x, vertex.y)),
  )
}

function boxScreenRect(
  box: [number, number, number, number],
  metrics: CanvasMetrics,
): { left: number; top: number; right: number; bottom: number; centerX: number; centerY: number } {
  const [x1, y1, x2, y2] = box
  const left = metrics.offsetX + Math.min(x1, x2) * metrics.scale
  const right = metrics.offsetX + Math.max(x1, x2) * metrics.scale
  const top = metrics.offsetY + Math.min(y1, y2) * metrics.scale
  const bottom = metrics.offsetY + Math.max(y1, y2) * metrics.scale
  return {
    left,
    top,
    right,
    bottom,
    centerX: (left + right) / 2,
    centerY: (top + bottom) / 2,
  }
}

function anchorPosition(
  box: [number, number, number, number],
  anchor: BadgeAnchor,
  metrics: CanvasMetrics,
): { centerX: number; centerY: number } {
  const rect = boxScreenRect(box, metrics)

  if (anchor === 'top-right') {
    return { centerX: rect.right, centerY: rect.top }
  }
  if (anchor === 'top-left') {
    return { centerX: rect.left, centerY: rect.top }
  }
  if (anchor === 'bottom-right') {
    return { centerX: rect.right, centerY: rect.bottom }
  }
  if (anchor === 'bottom-left') {
    return { centerX: rect.left, centerY: rect.bottom }
  }
  if (anchor === 'top-center') {
    return { centerX: rect.centerX, centerY: rect.top }
  }
  if (anchor === 'right-center') {
    return { centerX: rect.right, centerY: rect.centerY }
  }
  if (anchor === 'bottom-center') {
    return { centerX: rect.centerX, centerY: rect.bottom }
  }
  if (anchor === 'left-center') {
    return { centerX: rect.left, centerY: rect.centerY }
  }
  if (anchor === 'outside-top') {
    return {
      centerX: rect.centerX,
      centerY: rect.top - BADGE_SIZE / 2 - VERTEX_CLEAR_RADIUS,
    }
  }
  if (anchor === 'outside-right') {
    return {
      centerX: rect.right + BADGE_SIZE / 2 + VERTEX_CLEAR_RADIUS,
      centerY: rect.centerY,
    }
  }
  if (anchor === 'outside-bottom') {
    return {
      centerX: rect.centerX,
      centerY: rect.bottom + BADGE_SIZE / 2 + VERTEX_CLEAR_RADIUS,
    }
  }
  if (anchor === 'outside-left') {
    return {
      centerX: rect.left - BADGE_SIZE / 2 - VERTEX_CLEAR_RADIUS,
      centerY: rect.centerY,
    }
  }
  return { centerX: rect.centerX, centerY: rect.centerY }
}

function positionAt(
  centerX: number,
  centerY: number,
  anchor: BadgeAnchor,
  metrics: CanvasMetrics,
): BadgePosition {
  return {
    left: clamp(centerX - BADGE_SIZE / 2, 2, metrics.width - BADGE_SIZE - 2),
    top: clamp(centerY - BADGE_SIZE / 2, 2, metrics.height - BADGE_SIZE - 2),
    corner: anchor,
  }
}

/**
 * ✕ 默认贴在框右上角。四角都靠近盲道顶点时，依次尝试框中心和
 * 四条边的中点；仍没有足够空间时，在画布内逐格搜索一个不挡手柄的位置。
 * 只要画布上还有可用空间，徽标就不会盖住顶点。
 */
function placeBadge(
  box: [number, number, number, number],
  metrics: CanvasMetrics,
  vertices: ReadonlyArray<{ x: number; y: number }>,
): BadgePosition {
  const clearDistance = BADGE_SIZE / 2 + VERTEX_CLEAR_RADIUS
  let best:
    | { centerX: number; centerY: number; anchor: BadgeAnchor; clearance: number }
    | null = null

  const evaluate = (anchor: BadgeAnchor) => {
    const raw = anchorPosition(box, anchor, metrics)
    const placed = positionAt(raw.centerX, raw.centerY, anchor, metrics)
    const actualCenterX = placed.left + BADGE_SIZE / 2
    const actualCenterY = placed.top + BADGE_SIZE / 2
    const clearance = minClearance(actualCenterX, actualCenterY, vertices)
    if (!best || clearance > best.clearance) {
      best = {
        centerX: actualCenterX,
        centerY: actualCenterY,
        anchor,
        clearance,
      }
    }
    return { ...placed, clearance }
  }

  for (const corner of CORNER_ORDER) {
    const evaluated = evaluate(corner)
    if (evaluated.clearance >= clearDistance) {
      return {
        left: evaluated.left,
        top: evaluated.top,
        corner: evaluated.corner,
      }
    }
  }
  for (const anchor of FALLBACK_ANCHORS) {
    const evaluated = evaluate(anchor)
    if (evaluated.clearance >= clearDistance) {
      return {
        left: evaluated.left,
        top: evaluated.top,
        corner: evaluated.corner,
      }
    }
  }

  const maxLeft = Math.max(2, metrics.width - BADGE_SIZE - 2)
  const maxTop = Math.max(2, metrics.height - BADGE_SIZE - 2)
  const step = 8
  for (let top = 2; top <= maxTop; top += step) {
    for (let left = 2; left <= maxLeft; left += step) {
      const centerX = left + BADGE_SIZE / 2
      const centerY = top + BADGE_SIZE / 2
      const clearance = minClearance(centerX, centerY, vertices)
      if (clearance >= clearDistance) {
        return { left, top, corner: 'auto' }
      }
      if (!best || clearance > best.clearance) {
        best = { centerX, centerY, anchor: 'auto', clearance }
      }
    }
  }

  if (best) {
    return positionAt(best.centerX, best.centerY, best.anchor, metrics)
  }
  return positionAt(metrics.offsetX + 20, metrics.offsetY + 20, 'auto', metrics)
}

export function SampleErrorBadges({ metrics }: SampleErrorBadgesProps) {
  const sample = useCaseStore((state) => state.sample)
  const polygons = useCaseStore((state) => state.polygons)
  const threshold = useCaseStore((state) => state.threshold)
  const showBoxes = useCaseStore((state) => state.layers.detectionBoxes)
  const isDrawing = useCaseStore((state) => state.isDrawing)
  const detections = useLiveDetections()
  const [openKey, setOpenKey] = useState<string | null>(null)

  const comparison = useMemo(
    () => (sample ? compareSample(sample, detections ?? [], threshold) : null),
    [detections, sample, threshold],
  )

  const vertices = useMemo(
    () =>
      polygons.flatMap((polygon) =>
        polygon.points.map((point) => ({
          x: metrics.offsetX + point.x * metrics.scale,
          y: metrics.offsetY + point.y * metrics.scale,
        })),
      ),
    [metrics, polygons],
  )

  if (!sample || !comparison || !showBoxes || isDrawing) {
    return null
  }

  const badges: Badge[] = []
  for (const item of comparison.detections) {
    if (item.issues.length === 0) {
      continue
    }
    const values = {
      iou: item.iou.toFixed(2),
      matchIou: String(IOU_MATCH_THRESHOLD),
      aiLabel: item.detection.label_zh,
      matchedLabel: item.matchedGt?.label_zh ?? '',
      aiOccupancy: item.occupancy ? OCCUPIES_LABELS[item.occupancy.ai] : '',
      expectedOccupancy: item.occupancy
        ? OCCUPIES_LABELS[item.occupancy.expected]
        : '',
    }
    badges.push({
      key: `ai-${item.detection.id}`,
      issues: item.issues,
      box: item.detection.box,
      label: unique(item.issues.map(sampleIssueLabel)).join('；'),
      detail: item.issues
        .map((issue) => renderSampleIssue(issue, values))
        .join(' '),
      showAnswerBox: false,
    })
  }

  for (const item of comparison.groundTruth) {
    if (item.issues.length === 0) {
      continue
    }
    const specificIssue =
      item.issues.find(
        (issue) => issue === 'unknown_class' || issue === 'not_displayed',
      ) ?? 'missed'
    const values = {
      matchIou: String(IOU_MATCH_THRESHOLD),
      label: item.groundTruth.label_zh,
      note: item.groundTruth.note,
    }
    badges.push({
      key: `gt-${item.groundTruth.id}`,
      issues: item.issues,
      box: item.groundTruth.box,
      label: unique(item.issues.map(sampleIssueLabel)).join('；'),
      detail: renderSampleIssue(specificIssue, values),
      showAnswerBox: true,
    })
  }

  if (badges.length === 0) {
    return null
  }

  return (
    <div
      className="pointer-events-none absolute inset-0 z-20"
      data-testid="sample-error-layer"
      data-error-count={badges.length}
    >
      {badges.map((badge) => {
        const [x1, y1, x2, y2] = badge.box
        const position = placeBadge(badge.box, metrics, vertices)
        const left = position.left
        const top = position.top
        const answerLeft = metrics.offsetX + Math.min(x1, x2) * metrics.scale
        const answerTop = metrics.offsetY + Math.min(y1, y2) * metrics.scale
        const answerWidth = Math.abs(x2 - x1) * metrics.scale
        const answerHeight = Math.abs(y2 - y1) * metrics.scale
        const tooltipWidth = 280
        const tooltipLeft = clamp(left - 12, 8, metrics.width - tooltipWidth - 8)
        const tooltipBelow = top + BADGE_SIZE + 8
        const tooltipTop =
          tooltipBelow + 96 < metrics.height ? tooltipBelow : Math.max(8, top - 104)
        const isOpen = openKey === badge.key
        const tooltipId = `sample-error-detail-${badge.key}`

        return (
          <div key={badge.key}>
            {badge.showAnswerBox ? (
              <>
                <div
                  className="pointer-events-none absolute rounded-[4px] border-2 border-dashed border-primary/75"
                  style={{
                    left: answerLeft,
                    top: answerTop,
                    width: Math.max(2, answerWidth),
                    height: Math.max(2, answerHeight),
                  }}
                  aria-hidden="true"
                />
                <span
                  className="pointer-events-none absolute rounded-pill bg-primary px-2 py-0.5 text-sm font-medium text-surface"
                  style={{ left: answerLeft, top: Math.max(2, answerTop - 24) }}
                >
                  标准答案
                </span>
              </>
            ) : null}

            <button
              type="button"
              data-testid="sample-error-badge"
              data-error-kind={badge.issues.join('+')}
              data-error-id={badge.key}
              data-badge-corner={position.corner}
              aria-label={`查看错误类型：${badge.label}`}
              aria-expanded={isOpen}
              aria-describedby={isOpen ? tooltipId : undefined}
              onClick={(event) => {
                event.stopPropagation()
                setOpenKey(isOpen ? null : badge.key)
              }}
              className="pointer-events-auto absolute flex size-[26px] items-center justify-center rounded-pill border-2 border-surface bg-suspected text-surface shadow-card transition-transform duration-150 hover:scale-110 focus-visible:scale-110"
              style={{ left, top }}
            >
              <X className="size-4" strokeWidth={3} aria-hidden="true" />
            </button>

            {isOpen ? (
              <div
                id={tooltipId}
                role="tooltip"
                className="pointer-events-none absolute rounded-control border border-suspected/30 bg-surface p-3 text-sm leading-relaxed text-secondary shadow-pop"
                style={{
                  left: tooltipLeft,
                  top: tooltipTop,
                  width: tooltipWidth,
                }}
              >
                <p className="font-semibold text-suspected-ink">{badge.label}</p>
                <p className="mt-1">{badge.detail}</p>
              </div>
            ) : null}
          </div>
        )
      })}
    </div>
  )
}
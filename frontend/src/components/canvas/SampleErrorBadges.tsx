// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-22，R4A；修改：R4A-fix1 2026-11-22；修改：R4A-fix2 2026-11-22；修改：R5A 2026-11-24；修改：R5A-fix1 2026-11-24；修改：R5A-fix2 2026-11-24
import { X } from 'lucide-react'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'

import { IOU_MATCH_THRESHOLD } from '../../config/detection'
import { getKnowledgeCards } from '../../content/knowledgeCards'
import type { KnowledgeCardData } from '../../content/knowledgeCardSchema'
import {
  renderSampleIssue,
  sampleIssueLabel,
} from '../../content/sampleErrorContent'
import type { SampleIssueKind } from '../../content/sampleIssues'
import {
  OCCUPIES_LABELS,
  compareSample,
} from '../../lib/compare'
import {
  placeKnowledgeCard,
  type CardSize,
  type ScreenRect,
} from '../../lib/knowledgeCardPlacement'
import { useLiveDetections } from '../../lib/useLiveDetections'
import { useCaseStore } from '../../store/caseStore'
import { KnowledgeCard } from '../knowledge/KnowledgeCard'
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
  cards: KnowledgeCardData[]
}

interface CardGroup extends Badge {
  visibleCards: KnowledgeCardData[]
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

function cardStateKey(badgeKey: string, cardId: string): string {
  return `${badgeKey}:${cardId}`
}

/** 一个目标有多张卡片时，把最能解释这次错误的放在第一张（默认展开位）。 */
const CARD_DISPLAY_ORDER = [
  'unknown-class',
  'false-positive',
  'missed',
  'class',
  'iou',
  'ground-point',
  'polygon',
  'occlusion',
  'confidence',
  'bbox',
] as const

function prioritizeCards(cards: KnowledgeCardData[]): KnowledgeCardData[] {
  return cards.slice().sort((first, second) => {
    const firstIndex = CARD_DISPLAY_ORDER.indexOf(
      first.id as (typeof CARD_DISPLAY_ORDER)[number],
    )
    const secondIndex = CARD_DISPLAY_ORDER.indexOf(
      second.id as (typeof CARD_DISPLAY_ORDER)[number],
    )
    return (firstIndex < 0 ? 999 : firstIndex) - (secondIndex < 0 ? 999 : secondIndex)
  })
}

function fallbackGroupSize(
  group: CardGroup,
  openCardKey: string | null,
): CardSize {
  const openCard = group.visibleCards.some(
    (card) => cardStateKey(group.key, card.id) === openCardKey,
  )
  if (openCard) {
    return { width: 300, height: 320 }
  }
  if (openCardKey) {
    return { width: 300, height: 40 }
  }
  return {
    width: 300,
    height: group.visibleCards.length > 1 ? 184 : 128,
  }
}

function sameRect(first: ScreenRect, second: ScreenRect): boolean {
  return (
    Math.abs(first.left - second.left) < 0.5 &&
    Math.abs(first.top - second.top) < 0.5 &&
    Math.abs(first.right - second.right) < 0.5 &&
    Math.abs(first.bottom - second.bottom) < 0.5
  )
}

export function SampleErrorBadges({ metrics }: SampleErrorBadgesProps) {
  const sample = useCaseStore((state) => state.sample)
  const polygons = useCaseStore((state) => state.polygons)
  const threshold = useCaseStore((state) => state.threshold)
  const showBoxes = useCaseStore((state) => state.layers.detectionBoxes)
  const showAiErrors = useCaseStore((state) => state.showAiErrors)
  const isDrawing = useCaseStore((state) => state.isDrawing)
  const detections = useLiveDetections()
  const [openTooltipKey, setOpenTooltipKey] = useState<string | null>(null)
  const [openCardKey, setOpenCardKey] = useState<string | null>(null)
  const [dismissedCards, setDismissedCards] = useState<ReadonlySet<string>>(
    () => new Set(),
  )
  const [groupSizes, setGroupSizes] = useState<Record<string, CardSize>>({})
  const [stageOrigin, setStageOrigin] = useState({ left: 0, top: 0 })
  const groupRefs = useRef(new Map<string, HTMLDivElement>())
  const rootRef = useRef<HTMLDivElement>(null)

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

  const badges: Badge[] = []
  if (sample && comparison) {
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
        cards: prioritizeCards(getKnowledgeCards(item.cards)),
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
        cards: prioritizeCards(getKnowledgeCards(item.cards)),
      })
    }
  }

  const cardGroups: CardGroup[] = badges
    .map((badge) => ({
      ...badge,
      visibleCards: badge.cards.filter(
        (card) => !dismissedCards.has(cardStateKey(badge.key, card.id)),
      ),
    }))
    .filter((group) => group.visibleCards.length > 0)

  const openCardStillVisible = cardGroups.some((group) =>
    group.visibleCards.some(
      (card) => cardStateKey(group.key, card.id) === openCardKey,
    ),
  )
  const activeOpenCardKey = openCardStillVisible ? openCardKey : null
  const groupSignature = cardGroups
    .map(
      (group) =>
        `${group.key}:${group.visibleCards.map((card) => card.id).join(',')}`,
    )
    .join('|')

  // 后备卡片固定在视口里，需要知道画布的页面坐标，才能按目标实际位置留出左侧空隙。
  useLayoutEffect(() => {
    const rect = rootRef.current?.getBoundingClientRect()
    if (!rect) {
      return
    }
    setStageOrigin((current) =>
      Math.abs(current.left - rect.left) < 0.5 &&
      Math.abs(current.top - rect.top) < 0.5
        ? current
        : { left: rect.left, top: rect.top },
    )
  }, [metrics.height, metrics.width, sample?.id])

  // DOM 里卡片的实际宽高会随文字换行和“展开/胶囊”变化，量出来后再定位，
  // 才能保证放大缩小窗口后卡片既不压目标，也不跑出画布。
  useLayoutEffect(() => {
    const measure = () => {
      const next: Record<string, CardSize> = {}
      let changed = false
      for (const [key, element] of groupRefs.current) {
        if (element.offsetWidth > 0 && element.offsetHeight > 0) {
          next[key] = { width: element.offsetWidth, height: element.offsetHeight }
          const previous = groupSizes[key]
          if (
            !previous ||
            previous.width !== next[key].width ||
            previous.height !== next[key].height
          ) {
            changed = true
          }
        }
      }
      if (changed) {
        setGroupSizes(next)
      }
    }

    measure()
    if (typeof ResizeObserver === 'undefined') {
      return
    }
    const observer = new ResizeObserver(measure)
    for (const element of groupRefs.current.values()) {
      observer.observe(element)
    }
    return () => observer.disconnect()
  }, [groupSignature, activeOpenCardKey, groupSizes, metrics.width, metrics.height])

  if (
    !sample ||
    !comparison ||
    !showBoxes ||
    !showAiErrors ||
    isDrawing ||
    badges.length === 0
  ) {
    return null
  }

  const badgeLayouts = badges.map((badge) => ({
    badge,
    position: placeBadge(badge.box, metrics, vertices),
  }))
  const allBoxRects: ScreenRect[] = [
    ...comparison.detections.map((item) => boxScreenRect(item.detection.box, metrics)),
    ...comparison.groundTruth.map((item) => boxScreenRect(item.groundTruth.box, metrics)),
  ]
  const badgeRects: ScreenRect[] = badgeLayouts.map(({ position }) => ({
    left: position.left,
    top: position.top,
    right: position.left + BADGE_SIZE,
    bottom: position.top + BADGE_SIZE,
  }))

  const cardPlacements = new Map<string, ReturnType<typeof placeKnowledgeCard>>()
  const placedRects: ScreenRect[] = []
  for (const group of cardGroups) {
    const target = boxScreenRect(group.box, metrics)
    const size = groupSizes[group.key] ?? fallbackGroupSize(group, activeOpenCardKey)
    const obstacles = [...allBoxRects, ...badgeRects, ...placedRects].filter(
      (rect) => !sameRect(rect, target),
    )
    const placement = placeKnowledgeCard({
      target,
      canvas: { width: metrics.width, height: metrics.height },
      size,
      obstacles,
    })
    cardPlacements.set(group.key, placement)
    placedRects.push({
      left: placement.left,
      top: placement.top,
      right: placement.left + placement.width,
      bottom: placement.top + placement.height,
    })
  }

  // 画布内放不下的卡片统一停靠到目标左侧的竖向窄栏：宽度由所有后备目标
  // 的最左边缘决定，高度按真实卡片高度依次向上排，组与组之间留 8px。
  const fallbackEntries = cardGroups
    .map((group) => ({
      group,
      placement: cardPlacements.get(group.key),
    }))
    .filter(
      (
        entry,
      ): entry is {
        group: CardGroup
        placement: NonNullable<ReturnType<typeof placeKnowledgeCard>>
      } => Boolean(entry.placement?.fallback),
    )
  const minTargetLeft =
    fallbackEntries.length > 0
      ? Math.min(
          ...fallbackEntries.map(
            ({ group }) => stageOrigin.left + boxScreenRect(group.box, metrics).left,
          ),
        )
      : 0
  const fallbackWidth =
    fallbackEntries.length > 0
      ? Math.max(160, Math.min(300, Math.floor(minTargetLeft - 16 - 12)))
      : 300
  const dockPositions = new Map<
    string,
    { left: number; bottom: number; width: number }
  >()
  let usedBottom = 72
  for (const { group } of fallbackEntries) {
    const size =
      groupSizes[group.key] ?? fallbackGroupSize(group, activeOpenCardKey)
    dockPositions.set(group.key, {
      left: 16,
      bottom: usedBottom,
      width: fallbackWidth,
    })
    usedBottom += size.height + 8
  }

  return (
    <div
      ref={rootRef}
      className="pointer-events-none absolute inset-0 z-20"
      data-testid="sample-error-layer"
      data-error-count={badges.length}
      data-card-count={cardGroups.reduce(
        (total, group) => total + group.visibleCards.length,
        0,
      )}
    >
      {badgeLayouts.map(({ badge, position }) => {
        const [x1, y1, x2, y2] = badge.box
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
        const isOpen = openTooltipKey === badge.key
        const tooltipId = `sample-error-detail-${badge.key}`

        return (
          <div key={badge.key}>
            {badge.showAnswerBox ? (
              <>
                <div
                  className="pointer-events-none absolute rounded-[4px] border-2 border-dashed border-secondary/80"
                  style={{
                    left: answerLeft,
                    top: answerTop,
                    width: Math.max(2, answerWidth),
                    height: Math.max(2, answerHeight),
                  }}
                  data-testid="missed-answer-box"
                  data-target-id={badge.key}
                  aria-hidden="true"
                />
                <span
                  className="pointer-events-none absolute rounded-pill bg-secondary px-2 py-0.5 text-sm font-medium text-surface"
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
                setOpenTooltipKey(isOpen ? null : badge.key)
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

      {cardGroups.length > 0 ? (
        <div
          className="pointer-events-none absolute inset-0"
          data-testid="knowledge-card-layer"
        >
          {cardGroups.map((group) => {
            const placement = cardPlacements.get(group.key)
            if (!placement) {
              return null
            }
            const openCard = group.visibleCards.find(
              (card) => cardStateKey(group.key, card.id) === activeOpenCardKey,
            )
            // 同一目标只保留一张完整卡片作为“当前说明”，其余一律缩成小胶囊；
            // 任何一张展开时，画布上其他卡片也都缩成胶囊，避免遮住画面。
            const focusedCard =
              openCard ?? (activeOpenCardKey ? null : group.visibleCards[0])
            const otherCards = group.visibleCards.filter(
              (card) => card !== focusedCard,
            )
            return (
              <div
                key={`cards-${group.key}`}
                ref={(element) => {
                  if (element) {
                    groupRefs.current.set(group.key, element)
                  } else {
                    groupRefs.current.delete(group.key)
                  }
                }}
                className={`pointer-events-auto flex max-w-full flex-col items-start gap-2 ${
                  placement.fallback ? 'fixed z-[60]' : 'absolute'
                }`}
                style={
                  placement.fallback
                    ? {
                        left: dockPositions.get(group.key)?.left ?? 16,
                        bottom: dockPositions.get(group.key)?.bottom ?? 72,
                        top: 'auto',
                        width: dockPositions.get(group.key)?.width ?? fallbackWidth,
                      }
                    : { left: placement.left, top: placement.top }
                }
                data-testid="knowledge-card-group"
                data-target-id={group.key}
                data-card-side={placement.side}
                data-card-fallback={placement.fallback ? 'true' : 'false'}
                data-card-dock={placement.fallback ? 'left-rail' : ''}
                data-card-ids={group.visibleCards.map((card) => card.id).join(',')}
              >
                {placement.fallback ? (
                  <p
                    data-testid="knowledge-card-fallback-note"
                    className="w-full rounded-control border border-brand/40 bg-brand-soft px-2 py-1 text-sm leading-snug text-brand-ink shadow-card"
                  >
                    画布空间不足，卡片停靠在左侧
                  </p>
                ) : null}
                {focusedCard ? (
                  <KnowledgeCard
                    card={focusedCard}
                    expanded={Boolean(openCard)}
                    width={placement.fallback ? fallbackWidth : undefined}
                    onToggle={() => {
                      const key = cardStateKey(group.key, focusedCard.id)
                      setOpenCardKey((current) => (current === key ? null : key))
                    }}
                    onClose={() => {
                      setDismissedCards((current) => {
                        const next = new Set(current)
                        next.add(cardStateKey(group.key, focusedCard.id))
                        return next
                      })
                      setOpenCardKey(null)
                    }}
                  />
                ) : null}

                {otherCards.length > 0 ? (
                  <div className="flex max-w-[300px] flex-wrap gap-2">
                    {otherCards.map((card) => {
                      const key = cardStateKey(group.key, card.id)
                      return (
                        <KnowledgeCard
                          key={card.id}
                          card={card}
                          compact
                          expanded={false}
                          onToggle={() => setOpenCardKey(key)}
                          onClose={() => {
                            setDismissedCards((current) => {
                              const next = new Set(current)
                              next.add(key)
                              return next
                            })
                            setOpenCardKey(null)
                          }}
                        />
                      )
                    })}
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}
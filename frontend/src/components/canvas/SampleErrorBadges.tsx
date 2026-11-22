// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-22，R4A
import { X } from 'lucide-react'
import { useMemo, useState } from 'react'

import {
  AI_JUDGEMENT_LABELS,
  OCCUPIES_LABELS,
  SAMPLE_ISSUE_LABELS,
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
  kind: string
  box: [number, number, number, number]
  label: string
  detail: string
  showAnswerBox: boolean
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max))
}

function errorDetail(
  judgement: keyof typeof AI_JUDGEMENT_LABELS,
  issues: string[],
  values: {
    iou: number
    matchedLabel?: string
    aiLabel: string
    aiOccupancy?: string
    expectedOccupancy?: string
  },
): string {
  const parts: string[] = []
  if (issues.includes('false_positive')) {
    parts.push('误检：这里没有标准答案中的障碍物，AI 多画了一个框。')
  }
  if (issues.includes('offset')) {
    parts.push(
      `位置偏了：AI 框和标准框的 IoU 是 ${values.iou.toFixed(2)}，没有达到 0.5。`,
    )
  }
  if (issues.includes('wrong_class')) {
    parts.push(
      `类别认错了：AI 说是“${values.aiLabel}”，标准答案是“${values.matchedLabel ?? '另一个类别'}”。`,
    )
  }
  if (issues.includes('occupancy') && values.aiOccupancy && values.expectedOccupancy) {
    parts.push(
      `占用判断错了：AI 判为“${values.aiOccupancy}”，标准答案是“${values.expectedOccupancy}”。`,
    )
  }
  if (parts.length === 0) {
    parts.push(AI_JUDGEMENT_LABELS[judgement])
  }
  return parts.join(' ')
}

export function SampleErrorBadges({ metrics }: SampleErrorBadgesProps) {
  const sample = useCaseStore((state) => state.sample)
  const threshold = useCaseStore((state) => state.threshold)
  const showBoxes = useCaseStore((state) => state.layers.detectionBoxes)
  const isDrawing = useCaseStore((state) => state.isDrawing)
  const detections = useLiveDetections()
  const [openKey, setOpenKey] = useState<string | null>(null)

  const comparison = useMemo(
    () => (sample ? compareSample(sample, detections ?? [], threshold) : null),
    [detections, sample, threshold],
  )

  if (!sample || !comparison || !showBoxes || isDrawing) {
    return null
  }

  const badges: Badge[] = []
  for (const item of comparison.detections) {
    if (item.issues.length === 0) {
      continue
    }
    const labels = [...new Set(item.issues.map((issue) => SAMPLE_ISSUE_LABELS[issue]))]
    badges.push({
      key: `ai-${item.detection.id}`,
      kind: item.issues.join('+'),
      box: item.detection.box,
      label: labels.join('；'),
      detail: errorDetail(item.judgement, item.issues, {
        iou: item.iou,
        matchedLabel: item.matchedGt?.label_zh,
        aiLabel: item.detection.label_zh,
        aiOccupancy: item.occupancy ? OCCUPIES_LABELS[item.occupancy.ai] : undefined,
        expectedOccupancy: item.occupancy
          ? OCCUPIES_LABELS[item.occupancy.expected]
          : undefined,
      }),
      showAnswerBox: false,
    })
  }

  for (const item of comparison.groundTruth) {
    if (item.issues.length === 0) {
      continue
    }
    const unknown = item.unknownClass
    badges.push({
      key: `gt-${item.groundTruth.id}`,
      kind: item.issues.join('+'),
      box: item.groundTruth.box,
      label: unknown ? '漏检；模型不认识的物体' : '漏检',
      detail: unknown
        ? `漏检：AI 没有检出这个${item.groundTruth.label_zh}。它不在 COCO 80 类里，模型没有这个概念。标准答案：${item.groundTruth.note}`
        : `漏检：标准答案中有这个${item.groundTruth.label_zh}，但没有任何 AI 框与它达到 IoU 0.5。标准答案：${item.groundTruth.note}`,
      showAnswerBox: true,
    })
  }

  if (badges.length === 0) {
    return null
  }

  const badgeSize = 26

  return (
    <div
      className="pointer-events-none absolute inset-0 z-20"
      data-testid="sample-error-layer"
      data-error-count={badges.length}
    >
      {badges.map((badge) => {
        const [x1, y1, x2, y2] = badge.box
        const left = clamp(
          metrics.offsetX + Math.max(x1, x2) * metrics.scale - badgeSize / 2,
          2,
          metrics.width - badgeSize - 2,
        )
        const top = clamp(
          metrics.offsetY + Math.min(y1, y2) * metrics.scale - badgeSize / 2,
          2,
          metrics.height - badgeSize - 2,
        )
        const answerLeft = metrics.offsetX + Math.min(x1, x2) * metrics.scale
        const answerTop = metrics.offsetY + Math.min(y1, y2) * metrics.scale
        const answerWidth = Math.abs(x2 - x1) * metrics.scale
        const answerHeight = Math.abs(y2 - y1) * metrics.scale
        const tooltipWidth = 280
        const tooltipLeft = clamp(left - 12, 8, metrics.width - tooltipWidth - 8)
        const tooltipBelow = top + badgeSize + 8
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
              data-error-kind={badge.kind}
              data-error-id={badge.key}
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
                className="pointer-events-auto absolute rounded-control border border-suspected/30 bg-surface p-3 text-sm leading-relaxed text-secondary shadow-pop"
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
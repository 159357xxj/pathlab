// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-22，R4A
/**
 * 预设示例的“标准答案 vs AI 结果”比对。
 * 只在运行时根据冻结的 detections 和 groundTruth 计算，不保存计算结果。
 * 阈值只筛 AI 框；标准答案不会因为阈值变化而消失。
 */
import { TARGET_CLASS_WHITELIST } from '../config/detection'
import type {
  DetectionTargetData,
  GroundTruth,
  Occupies,
  Sample,
} from '../content/schema'
import type { OccupancyStatus } from './status'
import { iou, type Box } from './geometry'

export const AI_JUDGEMENTS = [
  'right',
  'wrong_class',
  'offset',
  'false_positive',
] as const

export const SAMPLE_ISSUE_KINDS = [
  'false_positive',
  'missed',
  'unknown_class',
  'offset',
  'wrong_class',
  'occupancy',
] as const

export type AiJudgement = (typeof AI_JUDGEMENTS)[number]
export type SampleIssueKind = (typeof SAMPLE_ISSUE_KINDS)[number]

export const AI_JUDGEMENT_LABELS: Record<AiJudgement, string> = {
  right: '画得对',
  wrong_class: '类别认错了',
  offset: '框的位置偏了',
  false_positive: '这里根本没有障碍物（误检）',
}

export const SAMPLE_ISSUE_LABELS: Record<SampleIssueKind, string> = {
  false_positive: '误检',
  missed: '漏检',
  unknown_class: '模型不认识的物体',
  offset: '框的位置偏了',
  wrong_class: '类别认错了',
  occupancy: '占用判断错了',
}

/** 每种错误对应的 R5 知识点卡片 id；同一目标可能同时触发多张卡片。 */
export const ISSUE_CARD_IDS: Record<SampleIssueKind, readonly string[]> = {
  false_positive: ['false-positive'],
  missed: ['missed'],
  unknown_class: ['unknown-class'],
  offset: ['iou'],
  wrong_class: ['class'],
  occupancy: ['ground-point', 'polygon'],
}

export const OCCUPIES_LABELS: Record<Occupies, string> = {
  yes: '占用',
  no: '不占用',
  unsure: '说不准',
}

const STATUS_TO_OCCUPIES: Partial<Record<OccupancyStatus, Occupies>> = {
  suspected: 'yes',
  review: 'unsure',
  clear: 'no',
}

export interface OccupancyComparison {
  ai: Occupies
  expected: Occupies
  matches: boolean
}

export interface DetectionComparison {
  detection: DetectionTargetData
  judgement: AiJudgement
  iou: number
  matchedGt: GroundTruth | null
  matchedGtId: string | null
  occupancy: OccupancyComparison | null
  issues: SampleIssueKind[]
  cards: string[]
}

export interface GroundTruthComparison {
  groundTruth: GroundTruth
  detected: boolean
  missed: boolean
  unknownClass: boolean
  bestDetectionId: string | null
  bestIou: number
  hasOverlapCandidate: boolean
  issues: SampleIssueKind[]
  cards: string[]
}

export interface SampleComparison {
  detections: DetectionComparison[]
  groundTruth: GroundTruthComparison[]
  /** 画布上需要显示的 AI 错误徽标数：AI 框错误 + 完全没被任何框靠近的标准答案。 */
  issueBadgeCount: number
}

interface Match {
  detection: DetectionTargetData
  groundTruth: GroundTruth
  iou: number
}

function normalizeBox(box: readonly number[]): Box {
  const [x1, y1, x2, y2] = box
  return [x1, y1, x2, y2]
}

function unique<T>(items: readonly T[]): T[] {
  return [...new Set(items)]
}

function cardsForIssues(
  issues: readonly SampleIssueKind[],
  groundTruth: GroundTruth | null,
  overrides: Sample['cardOverrides'],
): string[] {
  if (groundTruth && overrides?.[groundTruth.id]) {
    return unique(overrides[groundTruth.id])
  }
  return unique(issues.flatMap((issue) => ISSUE_CARD_IDS[issue]))
}

/**
 * 贪心一对一匹配：按置信度从高到低处理 AI 框，每个框占用一个尚未匹配、
 * 且与它 IoU 最大的标准框。IoU 低于 0.1 视为没有找到同一个目标。
 * 框本身用 IoU 0.5 / 0.1 两个阈值判定；类别只在 IoU ≥ 0.5 时比较。
 */
export function compareSample(
  sample: Sample,
  detections: readonly DetectionTargetData[],
  threshold: number,
): SampleComparison {
  const visible = detections
    .filter((detection) => detection.confidence >= threshold)
    .slice()
    .sort((first, second) => {
      if (second.confidence !== first.confidence) {
        return second.confidence - first.confidence
      }
      return first.id.localeCompare(second.id)
    })

  const available = new Map(sample.groundTruth.map((item) => [item.id, item]))
  const matches: Match[] = []

  for (const detection of visible) {
    let bestGroundTruth: GroundTruth | null = null
    let bestIou = 0

    for (const groundTruth of available.values()) {
      const value = iou(
        normalizeBox(detection.box),
        normalizeBox(groundTruth.box),
      )
      if (value > bestIou) {
        bestIou = value
        bestGroundTruth = groundTruth
      }
    }

    if (bestGroundTruth && bestIou >= 0.1) {
      available.delete(bestGroundTruth.id)
      matches.push({ detection, groundTruth: bestGroundTruth, iou: bestIou })
    }
  }

  const detectionsWithMatch = new Map(
    matches.map((match) => [match.detection.id, match]),
  )
  const groundTruthMatches = new Map(
    matches.map((match) => [match.groundTruth.id, match]),
  )

  const detectionComparisons = visible.map((detection) => {
    const match = detectionsWithMatch.get(detection.id) ?? null
    let judgement: AiJudgement
    if (!match) {
      judgement = 'false_positive'
    } else if (match.iou >= 0.5) {
      judgement =
        detection.class_name === match.groundTruth.class_name
          ? 'right'
          : 'wrong_class'
    } else {
      judgement = 'offset'
    }

    const issues: SampleIssueKind[] = []
    if (judgement === 'false_positive') {
      issues.push('false_positive')
    } else if (judgement === 'wrong_class') {
      issues.push('wrong_class')
    } else if (judgement === 'offset') {
      issues.push('offset')
    }

    let occupancy: OccupancyComparison | null = null
    const aiOccupies = STATUS_TO_OCCUPIES[detection.status]
    if (match && aiOccupies) {
      const matchesAnswer = aiOccupies === match.groundTruth.occupies
      occupancy = {
        ai: aiOccupies,
        expected: match.groundTruth.occupies,
        matches: matchesAnswer,
      }
      if (!matchesAnswer) {
        issues.push('occupancy')
      }
    }

    return {
      detection,
      judgement,
      iou: match?.iou ?? 0,
      matchedGt: match?.groundTruth ?? null,
      matchedGtId: match?.groundTruth.id ?? null,
      occupancy,
      issues,
      cards: cardsForIssues(
        issues,
        match?.groundTruth ?? null,
        sample.cardOverrides,
      ),
    }
  })

  const groundTruthComparisons = sample.groundTruth.map((groundTruth) => {
    const match = groundTruthMatches.get(groundTruth.id) ?? null
    const detected = Boolean(match && match.iou >= 0.5)
    const missed = !detected
    const unknownClass =
      missed && !TARGET_CLASS_WHITELIST.has(groundTruth.class_name)
    const hasOverlapCandidate = Boolean(match)

    // 若已经有一个“位置偏了”的 AI 框，错误显示在 AI 框上，不再额外显示
    // “漏检”标准框，避免同一个目标出现两枚红色 ✕。
    const issues: SampleIssueKind[] = []
    if (missed && !hasOverlapCandidate) {
      issues.push('missed')
    }
    if (unknownClass && !hasOverlapCandidate) {
      issues.push('unknown_class')
    }

    return {
      groundTruth,
      detected,
      missed,
      unknownClass,
      bestDetectionId: match?.detection.id ?? null,
      bestIou: match?.iou ?? 0,
      hasOverlapCandidate,
      issues,
      cards: cardsForIssues(issues, groundTruth, sample.cardOverrides),
    }
  })

  const aiIssueCount = detectionComparisons.filter(
    (comparison) => comparison.issues.length > 0,
  ).length
  const missedBadgeCount = groundTruthComparisons.filter(
    (comparison) => comparison.issues.length > 0,
  ).length

  return {
    detections: detectionComparisons,
    groundTruth: groundTruthComparisons,
    issueBadgeCount: aiIssueCount + missedBadgeCount,
  }
}
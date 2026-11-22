// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-22，R3B
import { OCCUPANCY_STATUSES, type OccupancyStatus } from './status'
import { judgeOccupancy } from './occupancy'
import type { Box } from './geometry'
import type { DetectionTarget, TrackPolygon } from '../store/caseStore'

export const STATUS_SORT_ORDER: Record<OccupancyStatus, number> = {
  suspected: 0,
  review: 1,
  clear: 2,
  undetermined: 3,
}

export interface DetectionSummary {
  total: number
  visible: DetectionTarget[]
  counts: Record<OccupancyStatus, number>
}

function emptyCounts(): Record<OccupancyStatus, number> {
  return {
    suspected: 0,
    review: 0,
    clear: 0,
    undetermined: 0,
  }
}

/**
 * 检测结果只在推理时向后端要一次；之后盲道顶点变化时，用前端同一份
 * occupancy.ts 重新判断，避免再跑模型，也保证画布、统计和列表同步。
 */
export function applyLiveOccupancy(
  detections: readonly DetectionTarget[],
  polygons: readonly TrackPolygon[],
): DetectionTarget[] {
  const coordinates = polygons.map(
    (polygon) =>
      polygon.points.map((point) => [point.x, point.y] as [number, number]),
  )

  return detections.map((target) => {
    const verdict = judgeOccupancy(target.box as Box, coordinates, target.class_name)
    return {
      ...target,
      status: verdict.status,
      reason: verdict.reason,
      ground_point: verdict.ground_point,
      overlap_ratio: verdict.overlap_ratio,
    }
  })
}

/** 阈值以上的结果按“疑似占用 → 需人工复核 → 未占用 → 未判定”排序。 */
export function sortDetections(detections: readonly DetectionTarget[]): DetectionTarget[] {
  return detections.slice().sort((first, second) => {
    const statusDifference =
      STATUS_SORT_ORDER[first.status] - STATUS_SORT_ORDER[second.status]
    if (statusDifference !== 0) {
      return statusDifference
    }
    if (second.confidence !== first.confidence) {
      return second.confidence - first.confidence
    }
    return first.id.localeCompare(second.id)
  })
}

export function summarizeDetections(
  detections: readonly DetectionTarget[] | null,
  threshold: number,
): DetectionSummary {
  if (!detections) {
    return { total: 0, visible: [], counts: emptyCounts() }
  }

  const visible = detections.filter((target) => target.confidence >= threshold)
  const counts = emptyCounts()
  for (const target of visible) {
    counts[target.status] += 1
  }

  return {
    total: detections.length,
    visible: sortDetections(visible),
    counts,
  }
}

export function statusCountEntries(
  counts: Record<OccupancyStatus, number>,
): Array<{ status: OccupancyStatus; count: number }> {
  return OCCUPANCY_STATUSES.map((status) => ({ status, count: counts[status] }))
}
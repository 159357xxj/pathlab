// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R3A
/**
 * 占用判断纯函数。规则与 backend/app/occupancy.py 保持一致，
 * 两边都必须通过 shared/occupancy_cases.json 的全部用例。
 */

import { REVIEW_OVERLAP_RATIO } from '../config/detection'
import {
  overlapRatio,
  pointInPolygon,
  polygonArea,
  polygonSelfIntersects,
  type Box,
  type Point,
} from './geometry'
import type { OccupancyStatus } from './status'

export interface OccupancyVerdict {
  status: OccupancyStatus
  reason: string
  ground_point: [number, number]
  overlap_ratio: number
}

export const POLYGON_CROSSING_MESSAGE = '盲道区域的边线不能交叉'
export const POLYGON_ZERO_AREA_MESSAGE = '盲道区域的面积为 0，请调整顶点'

type PolygonArray = readonly (readonly [number, number])[]

function toPoints(coordinates: PolygonArray): Point[] {
  return coordinates.map(([x, y]) => ({ x, y }))
}

export function groundPoint(box: Box): [number, number] {
  const [x1, , x2, y2] = box
  return [(x1 + x2) / 2, y2]
}

/** 点是否落在任一多边形内部或边上。 */
export function pointInPolygons(point: Point, polygons: readonly PolygonArray[]): boolean {
  return polygons.some((polygon) => pointInPolygon(point, toPoints(polygon)))
}

export function overlapRatioForBox(box: Box, polygons: readonly PolygonArray[]): number {
  return overlapRatio(
    box,
    polygons.map((polygon) => toPoints(polygon)),
  )
}

function percent(ratio: number): number {
  return Math.floor(ratio * 100 + 0.5)
}

export function roundTo(value: number, digits: number): number {
  const factor = 10 ** digits
  return Math.round((value + Number.EPSILON) * factor) / factor
}

/** 检查多边形能否参与判断，返回给用户看的中文原因。 */
export function polygonProblem(coordinates: readonly Point[]): string | null {
  if (polygonSelfIntersects(coordinates)) {
    return POLYGON_CROSSING_MESSAGE
  }
  if (polygonArea(coordinates) <= 0) {
    return POLYGON_ZERO_AREA_MESSAGE
  }
  return null
}

/** 与后端 judge 相同：按接地点 → 重叠比例的顺序判断占用状态。 */
export function judgeOccupancy(
  box: Box,
  polygons: readonly PolygonArray[],
  className: string,
): OccupancyVerdict {
  const ground = groundPoint(box)
  let status: OccupancyStatus
  let reason: string
  let ratio = 0

  if (polygons.length === 0) {
    status = 'undetermined'
    reason = '尚未标注盲道区域'
  } else {
    ratio = overlapRatioForBox(box, polygons)
    if (pointInPolygons({ x: ground[0], y: ground[1] }, polygons)) {
      status = 'suspected'
      reason = '底边中心点位于盲道区域内'
    } else if (ratio >= REVIEW_OVERLAP_RATIO) {
      status = 'review'
      reason = `检测框与盲道重叠 ${percent(ratio)}%，但接地点在盲道外`
    } else {
      status = 'clear'
      reason = `接地点不在盲道内，重叠比例 ${percent(ratio)}%`
    }
  }

  if (className === 'person') {
    reason = `${reason}（行人多为临时经过）`
  }

  return {
    status,
    reason,
    ground_point: [roundTo(ground[0], 3), roundTo(ground[1], 3)],
    overlap_ratio: roundTo(ratio, 4),
  }
}

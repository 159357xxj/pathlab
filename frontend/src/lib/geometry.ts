// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R3A
/**
 * 画布与占用判断共用的几何纯函数。
 * 坐标一律是原图像素坐标；显示时由画布组件统一乘以缩放比例。
 */

export interface Point {
  x: number
  y: number
}

export type Box = readonly [number, number, number, number]

const EPSILON = 1e-9

export function pointsEqual(first: Point, second: Point, tolerance = EPSILON): boolean {
  return Math.abs(first.x - second.x) <= tolerance && Math.abs(first.y - second.y) <= tolerance
}

function cross(origin: Point, first: Point, second: Point): number {
  return (
    (first.x - origin.x) * (second.y - origin.y) -
    (first.y - origin.y) * (second.x - origin.x)
  )
}

function pointOnSegment(point: Point, start: Point, end: Point): boolean {
  if (Math.abs(cross(start, end, point)) > EPSILON) {
    return false
  }
  return (
    point.x >= Math.min(start.x, end.x) - EPSILON &&
    point.x <= Math.max(start.x, end.x) + EPSILON &&
    point.y >= Math.min(start.y, end.y) - EPSILON &&
    point.y <= Math.max(start.y, end.y) + EPSILON
  )
}

/** 点是否在多边形内部或边上。 */
export function pointInPolygon(point: Point, polygon: readonly Point[]): boolean {
  if (polygon.length < 3) {
    return false
  }

  for (let index = 0; index < polygon.length; index += 1) {
    const start = polygon[index]
    const end = polygon[(index + 1) % polygon.length]
    if (pointOnSegment(point, start, end)) {
      return true
    }
  }

  let inside = false
  for (let index = 0, previous = polygon.length - 1; index < polygon.length; previous = index++) {
    const currentPoint = polygon[index]
    const previousPoint = polygon[previous]
    const crossesRay =
      currentPoint.y > point.y !== previousPoint.y > point.y &&
      point.x <
        ((previousPoint.x - currentPoint.x) * (point.y - currentPoint.y)) /
          (previousPoint.y - currentPoint.y) +
          currentPoint.x
    if (crossesRay) {
      inside = !inside
    }
  }
  return inside
}

/** 鞋带公式的有符号面积，逆时针为正。 */
export function polygonSignedArea(polygon: readonly Point[]): number {
  if (polygon.length < 3) {
    return 0
  }
  let total = 0
  for (let index = 0; index < polygon.length; index += 1) {
    const current = polygon[index]
    const next = polygon[(index + 1) % polygon.length]
    total += current.x * next.y - next.x * current.y
  }
  return total / 2
}

/** 多边形面积（鞋带公式，取绝对值）。 */
export function polygonArea(polygon: readonly Point[]): number {
  return Math.abs(polygonSignedArea(polygon))
}

function normalizeBox(box: Box): Box {
  const [x1, y1, x2, y2] = box
  return [Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2)]
}

export function boxArea(box: Box): number {
  const [x1, y1, x2, y2] = normalizeBox(box)
  return Math.max(0, x2 - x1) * Math.max(0, y2 - y1)
}

/** 两条线段是否相交，端点接触和共线重叠也算。 */
export function segmentsIntersect(
  firstStart: Point,
  firstEnd: Point,
  secondStart: Point,
  secondEnd: Point,
): boolean {
  const d1 = cross(secondStart, secondEnd, firstStart)
  const d2 = cross(secondStart, secondEnd, firstEnd)
  const d3 = cross(firstStart, firstEnd, secondStart)
  const d4 = cross(firstStart, firstEnd, secondEnd)

  if (
    ((d1 > EPSILON && d2 < -EPSILON) || (d1 < -EPSILON && d2 > EPSILON)) &&
    ((d3 > EPSILON && d4 < -EPSILON) || (d3 < -EPSILON && d4 > EPSILON))
  ) {
    return true
  }

  return (
    (Math.abs(d1) <= EPSILON && pointOnSegment(firstStart, secondStart, secondEnd)) ||
    (Math.abs(d2) <= EPSILON && pointOnSegment(firstEnd, secondStart, secondEnd)) ||
    (Math.abs(d3) <= EPSILON && pointOnSegment(secondStart, firstStart, firstEnd)) ||
    (Math.abs(d4) <= EPSILON && pointOnSegment(secondEnd, firstStart, firstEnd))
  )
}

/** 多边形是否自相交；相邻边共用端点不算。 */
export function polygonSelfIntersects(polygon: readonly Point[]): boolean {
  const points = polygon.slice()
  if (points.length > 1 && pointsEqual(points[0], points[points.length - 1])) {
    points.pop()
  }
  if (points.length < 3) {
    return false
  }

  const edges = points.map((point, index) => ({
    start: point,
    end: points[(index + 1) % points.length],
  }))

  for (const edge of edges) {
    if (pointsEqual(edge.start, edge.end)) {
      return true
    }
  }

  for (let first = 0; first < edges.length; first += 1) {
    for (let second = first + 1; second < edges.length; second += 1) {
      const adjacent = second === first + 1 || (first === 0 && second === edges.length - 1)
      if (adjacent) {
        continue
      }
      if (
        segmentsIntersect(
          edges[first].start,
          edges[first].end,
          edges[second].start,
          edges[second].end,
        )
      ) {
        return true
      }
    }
  }
  return false
}

/** 新增加的一条边是否与已有的非相邻边交叉（绘制过程中逐步检查）。 */
export function newEdgeCrossesPolyline(points: readonly Point[]): boolean {
  if (points.length < 4) {
    return false
  }
  const newStart = points[points.length - 2]
  const newEnd = points[points.length - 1]
  for (let index = 0; index < points.length - 3; index += 1) {
    if (segmentsIntersect(newStart, newEnd, points[index], points[index + 1])) {
      return true
    }
  }
  return false
}

function clipAgainstEdge(
  polygon: readonly Point[],
  inside: (point: Point) => boolean,
  intersect: (start: Point, end: Point) => Point,
): Point[] {
  if (polygon.length === 0) {
    return []
  }
  const output: Point[] = []
  let previous = polygon[polygon.length - 1]
  let previousInside = inside(previous)

  for (const current of polygon) {
    const currentInside = inside(current)
    if (currentInside) {
      if (!previousInside) {
        output.push(intersect(previous, current))
      }
      output.push(current)
    } else if (previousInside) {
      output.push(intersect(previous, current))
    }
    previous = current
    previousInside = currentInside
  }
  return output
}

/** Sutherland–Hodgman：用矩形裁剪多边形，返回交集多边形。 */
export function clipPolygonToRect(polygon: readonly Point[], box: Box): Point[] {
  const [left, top, right, bottom] = normalizeBox(box)
  let output = polygon.slice()

  output = clipAgainstEdge(
    output,
    (point) => point.x >= left - EPSILON,
    (start, end) => {
      const ratio = (left - start.x) / (end.x - start.x)
      return { x: left, y: start.y + (end.y - start.y) * ratio }
    },
  )
  output = clipAgainstEdge(
    output,
    (point) => point.x <= right + EPSILON,
    (start, end) => {
      const ratio = (right - start.x) / (end.x - start.x)
      return { x: right, y: start.y + (end.y - start.y) * ratio }
    },
  )
  output = clipAgainstEdge(
    output,
    (point) => point.y >= top - EPSILON,
    (start, end) => {
      const ratio = (top - start.y) / (end.y - start.y)
      return { x: start.x + (end.x - start.x) * ratio, y: top }
    },
  )
  output = clipAgainstEdge(
    output,
    (point) => point.y <= bottom + EPSILON,
    (start, end) => {
      const ratio = (bottom - start.y) / (end.y - start.y)
      return { x: start.x + (end.x - start.x) * ratio, y: bottom }
    },
  )
  return output
}

/** 检测框与一个多边形的交集面积。 */
export function boxPolygonIntersectionArea(box: Box, polygon: readonly Point[]): number {
  return polygonArea(clipPolygonToRect(polygon, box))
}

/**
 * 重叠比例 = 各多边形与检测框交集面积之和 / 检测框面积。
 * 按需求逐个求交再相加（不先求并集），最后上限为 1。
 */
export function overlapRatio(box: Box, polygons: readonly (readonly Point[])[]): number {
  const area = boxArea(box)
  if (area <= 0 || polygons.length === 0) {
    return 0
  }
  let intersection = 0
  for (const polygon of polygons) {
    intersection += boxPolygonIntersectionArea(box, polygon)
  }
  return Math.min(intersection / area, 1)
}

/** 两个检测框的 IoU；并集为 0（如零面积框）时返回 0。 */
export function iou(first: Box, second: Box): number {
  const [ax1, ay1, ax2, ay2] = normalizeBox(first)
  const [bx1, by1, bx2, by2] = normalizeBox(second)
  const intersectionWidth = Math.max(0, Math.min(ax2, bx2) - Math.max(ax1, bx1))
  const intersectionHeight = Math.max(0, Math.min(ay2, by2) - Math.max(ay1, by1))
  const intersection = intersectionWidth * intersectionHeight
  const union = boxArea(first) + boxArea(second) - intersection
  if (union <= 0) {
    return 0
  }
  return intersection / union
}

export function clampPoint(point: Point, width: number, height: number): Point {
  return {
    x: Math.min(Math.max(point.x, 0), width),
    y: Math.min(Math.max(point.y, 0), height),
  }
}

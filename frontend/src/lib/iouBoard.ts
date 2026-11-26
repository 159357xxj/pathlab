// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-26，R6B
/**
 * IoU 量尺画板的几何纯函数：交集矩形、并集面积、并集轮廓、拖动与缩放的限制。
 * 坐标是画板单位（虚拟画布），与图片像素无关；IoU 本身复用 geometry.ts 的 iou()。
 */
import { boxArea, polygonSignedArea, type Box, type Point } from './geometry'

export type BoxCorner = 'nw' | 'ne' | 'sw' | 'se'

/** 画板尺寸（画板单位，与图片像素无关）。 */
export const IOU_BOARD_WIDTH = 640
export const IOU_BOARD_HEIGHT = 400
/** 固定的黄框 A：当作标准答案。 */
export const IOU_FIXED_BOX: Box = [150, 120, 330, 300]
/**
 * 蓝框 B 的初始位置：IoU 约 0.46，略低于 0.5，
 * 让学生必须真的调一下才能完成“把 IoU 调到 0.5 以上”的挑战。
 */
export const IOU_INITIAL_BOX: Box = [190, 150, 380, 330]
/** 缩放时的最小边长。 */
export const IOU_MIN_BOX_SIZE = 40

const EPSILON = 1e-9

function normalize(box: Box): Box {
  const [x1, y1, x2, y2] = box
  return [Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2)]
}

/** 两个框的交集矩形；没有面积重叠时返回 null。 */
export function boxIntersection(first: Box, second: Box): Box | null {
  const [ax1, ay1, ax2, ay2] = normalize(first)
  const [bx1, by1, bx2, by2] = normalize(second)
  const x1 = Math.max(ax1, bx1)
  const y1 = Math.max(ay1, by1)
  const x2 = Math.min(ax2, bx2)
  const y2 = Math.min(ay2, by2)
  if (x2 - x1 <= EPSILON || y2 - y1 <= EPSILON) {
    return null
  }
  return [x1, y1, x2, y2]
}

export function intersectionArea(first: Box, second: Box): number {
  const box = boxIntersection(first, second)
  return box ? boxArea(box) : 0
}

/** 并集面积 = 两个框面积之和减去交集面积。 */
export function unionArea(first: Box, second: Box): number {
  return boxArea(first) + boxArea(second) - intersectionArea(first, second)
}

function uniqueSorted(values: readonly number[]): number[] {
  const sorted = values.slice().sort((first, second) => first - second)
  return sorted.filter(
    (value, index) => index === 0 || Math.abs(value - sorted[index - 1]) > EPSILON,
  )
}

function insideRect(rect: Box, x: number, y: number): boolean {
  return x >= rect[0] && x <= rect[2] && y >= rect[1] && y <= rect[3]
}

const pointKey = (point: Point) => `${point.x.toFixed(3)},${point.y.toFixed(3)}`

/** 去掉环上位于同一条直线中间的点，让轮廓只保留真正的拐角。 */
function simplifyLoop(points: readonly Point[]): Point[] {
  if (points.length <= 3) {
    return points.slice()
  }
  return points.filter((current, index) => {
    const previous = points[(index - 1 + points.length) % points.length]
    const next = points[(index + 1) % points.length]
    const cross =
      (current.x - previous.x) * (next.y - current.y) -
      (current.y - previous.y) * (next.x - current.x)
    return Math.abs(cross) > 1e-6
  })
}

/**
 * 两个轴对齐框的并集轮廓，返回若干条闭合折线（不相交时是两条）。
 * 做法：按四个边界坐标切格子，标出被任一框覆盖的格子，再取出与非空格子相邻的边串成环。
 * 这样“十字形”“凸字形”等重合情况都能得到正确的外轮廓，而不是把两个框的边叠在一起。
 */
export function unionOutline(first: Box, second: Box): Point[][] {
  const a = normalize(first)
  const b = normalize(second)
  const xs = uniqueSorted([a[0], a[2], b[0], b[2]])
  const ys = uniqueSorted([a[1], a[3], b[1], b[3]])
  if (xs.length < 2 || ys.length < 2) {
    return []
  }

  const columns = xs.length - 1
  const rows = ys.length - 1
  const filled: boolean[][] = Array.from({ length: columns }, () =>
    Array.from({ length: rows }, () => false),
  )
  for (let column = 0; column < columns; column += 1) {
    for (let row = 0; row < rows; row += 1) {
      const centerX = (xs[column] + xs[column + 1]) / 2
      const centerY = (ys[row] + ys[row + 1]) / 2
      filled[column][row] = insideRect(a, centerX, centerY) || insideRect(b, centerX, centerY)
    }
  }

  const segments: Array<[Point, Point]> = []
  const isFilled = (column: number, row: number) =>
    column >= 0 &&
    column < columns &&
    row >= 0 &&
    row < rows &&
    filled[column][row]

  for (let column = 0; column < columns; column += 1) {
    for (let row = 0; row < rows; row += 1) {
      if (!filled[column][row]) {
        continue
      }
      const left = xs[column]
      const right = xs[column + 1]
      const top = ys[row]
      const bottom = ys[row + 1]
      if (!isFilled(column, row - 1)) {
        segments.push([
          { x: left, y: top },
          { x: right, y: top },
        ])
      }
      if (!isFilled(column, row + 1)) {
        segments.push([
          { x: left, y: bottom },
          { x: right, y: bottom },
        ])
      }
      if (!isFilled(column - 1, row)) {
        segments.push([
          { x: left, y: top },
          { x: left, y: bottom },
        ])
      }
      if (!isFilled(column + 1, row)) {
        segments.push([
          { x: right, y: top },
          { x: right, y: bottom },
        ])
      }
    }
  }

  const byPoint = new Map<string, number[]>()
  segments.forEach((segment, index) => {
    for (const point of segment) {
      const key = pointKey(point)
      const list = byPoint.get(key)
      if (list) {
        list.push(index)
      } else {
        byPoint.set(key, [index])
      }
    }
  })

  const used = segments.map(() => false)
  const loops: Point[][] = []
  for (let start = 0; start < segments.length; start += 1) {
    if (used[start]) {
      continue
    }
    used[start] = true
    const loop: Point[] = [segments[start][0], segments[start][1]]
    let current = segments[start][1]
    while (pointKey(current) !== pointKey(loop[0])) {
      const candidates = byPoint.get(pointKey(current)) ?? []
      const next = candidates.find((index) => !used[index])
      if (next === undefined) {
        break
      }
      used[next] = true
      const [firstPoint, secondPoint] = segments[next]
      current =
        pointKey(firstPoint) === pointKey(current) ? secondPoint : firstPoint
      loop.push(current)
    }
    // 闭合环的最后一个点与首个点重合，去掉它，渲染时再画闭合路径。
    if (loop.length > 2 && pointKey(loop[loop.length - 1]) === pointKey(loop[0])) {
      loop.pop()
    }
    const simplified = simplifyLoop(loop)
    if (simplified.length >= 3) {
      loops.push(simplified)
    }
  }
  return loops
}

/** 把框限制在画板内；框比画板还大时按画板尺寸截断。 */
export function clampBoxToBoard(box: Box, width: number, height: number): Box {
  const [x1, y1, x2, y2] = normalize(box)
  const boxWidth = Math.min(x2 - x1, width)
  const boxHeight = Math.min(y2 - y1, height)
  const left = Math.min(Math.max(x1, 0), Math.max(width - boxWidth, 0))
  const top = Math.min(Math.max(y1, 0), Math.max(height - boxHeight, 0))
  return [left, top, left + boxWidth, top + boxHeight]
}

/** 平移框，保持尺寸，超出画板时贴着边走。 */
export function moveBoxBy(
  box: Box,
  deltaX: number,
  deltaY: number,
  width: number,
  height: number,
): Box {
  const [x1, y1, x2, y2] = normalize(box)
  return clampBoxToBoard([x1 + deltaX, y1 + deltaY, x2 + deltaX, y2 + deltaY], width, height)
}

/** 拖某个角缩放框；最小边长由 minSize 保证，整框始终留在画板内。 */
export function resizeBox(
  box: Box,
  corner: BoxCorner,
  target: Point,
  width: number,
  height: number,
  minSize = 40,
): Box {
  const [x1, y1, x2, y2] = normalize(box)
  const targetX = Math.min(Math.max(target.x, 0), width)
  const targetY = Math.min(Math.max(target.y, 0), height)
  let left = x1
  let top = y1
  let right = x2
  let bottom = y2

  if (corner === 'nw' || corner === 'sw') {
    left = Math.min(targetX, right - minSize)
  } else {
    right = Math.max(targetX, left + minSize)
  }
  if (corner === 'nw' || corner === 'ne') {
    top = Math.min(targetY, bottom - minSize)
  } else {
    bottom = Math.max(targetY, top + minSize)
  }
  return clampBoxToBoard([left, top, right, bottom], width, height)
}

/** 框的四个角在画板上的位置。 */
export function boxCorners(box: Box): Record<BoxCorner, Point> {
  const [x1, y1, x2, y2] = normalize(box)
  return {
    nw: { x: x1, y: y1 },
    ne: { x: x2, y: y1 },
    sw: { x: x1, y: y2 },
    se: { x: x2, y: y2 },
  }
}

/** 把折线转成 SVG path 的 d 属性（闭合）。 */
export function closedPath(points: readonly Point[]): string {
  if (points.length === 0) {
    return ''
  }
  const [first, ...rest] = points
  return `M ${first.x} ${first.y} ${rest.map((point) => `L ${point.x} ${point.y}`).join(' ')} Z`
}

function outwardNormal(start: Point, end: Point, sign: number): Point {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const length = Math.hypot(dx, dy) || 1
  return { x: (sign * dy) / length, y: (-sign * dx) / length }
}

/**
 * 把闭合的直角多边形向外扩 delta（画“并集轮廓”时用，避免灰线压在框的实线上）。
 * 直角多边形的角点外扩量正好是两条相邻边法线之和，所以逐顶点相加即可。
 * 方向用面积校验：若扩出来反而变小，说明法线反了，翻转重算。
 */
export function offsetClosedLoop(points: readonly Point[], delta: number): Point[] {
  if (points.length < 3 || delta === 0) {
    return points.slice()
  }
  const originalArea = Math.abs(polygonSignedArea(points))
  const sign = polygonSignedArea(points) >= 0 ? 1 : -1

  const build = (normalSign: number): Point[] =>
    points.map((current, index) => {
      const previous = points[(index - 1 + points.length) % points.length]
      const next = points[(index + 1) % points.length]
      const first = outwardNormal(previous, current, normalSign)
      const second = outwardNormal(current, next, normalSign)
      return {
        x: current.x + (first.x + second.x) * delta,
        y: current.y + (first.y + second.y) * delta,
      }
    })

  const candidate = build(sign)
  return Math.abs(polygonSignedArea(candidate)) >= originalArea
    ? candidate
    : build(-sign)
}
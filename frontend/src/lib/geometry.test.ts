// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R3A
import { describe, expect, it } from 'vitest'

import {
  boxPolygonIntersectionArea,
  clipPolygonToRect,
  iou,
  newEdgeCrossesPolyline,
  overlapRatio,
  pointInPolygon,
  polygonArea,
  polygonSelfIntersects,
  segmentsIntersect,
  type Box,
  type Point,
} from './geometry'

const square: Point[] = [
  { x: 0, y: 0 },
  { x: 100, y: 0 },
  { x: 100, y: 100 },
  { x: 0, y: 100 },
]

describe('点与多边形', () => {
  it('识别内部、外部、边上和顶点', () => {
    expect(pointInPolygon({ x: 50, y: 50 }, square)).toBe(true)
    expect(pointInPolygon({ x: 150, y: 50 }, square)).toBe(false)
    expect(pointInPolygon({ x: 100, y: 50 }, square)).toBe(true)
    expect(pointInPolygon({ x: 0, y: 0 }, square)).toBe(true)
  })

  it('凹多边形的凹口算外部', () => {
    const lShape: Point[] = [
      { x: 0, y: 0 },
      { x: 60, y: 0 },
      { x: 60, y: 20 },
      { x: 20, y: 20 },
      { x: 20, y: 60 },
      { x: 0, y: 60 },
    ]
    expect(pointInPolygon({ x: 10, y: 10 }, lShape)).toBe(true)
    expect(pointInPolygon({ x: 40, y: 40 }, lShape)).toBe(false)
  })
})

describe('面积与裁剪', () => {
  it('鞋带公式计算三角形和正方形', () => {
    expect(
      polygonArea([
        { x: 0, y: 0 },
        { x: 4, y: 0 },
        { x: 0, y: 3 },
      ]),
    ).toBe(6)
    expect(polygonArea(square)).toBe(10_000)
  })

  it('Sutherland–Hodgman 裁剪出半个正方形', () => {
    const clipped = clipPolygonToRect(square, [50, 0, 150, 100])
    expect(polygonArea(clipped)).toBe(5_000)
    expect(boxPolygonIntersectionArea([50, 0, 150, 100], square)).toBe(5_000)
  })

  it('完全不重叠时交集为 0', () => {
    expect(boxPolygonIntersectionArea([200, 200, 300, 300], square)).toBe(0)
    expect(clipPolygonToRect(square, [200, 200, 300, 300])).toHaveLength(0)
  })

  it('重叠比例逐个多边形相加并封顶 1.0', () => {
    const doubleCounted = overlapRatio([0, 0, 100, 100], [square, square])
    expect(doubleCounted).toBe(1)
    expect(overlapRatio([0, 0, 100, 100], [square])).toBe(1)
    expect(overlapRatio([0, 0, 0, 100], [square])).toBe(0)
  })
})

describe('IoU', () => {
  it('完全重合为 1', () => {
    expect(iou([0, 0, 10, 10], [0, 0, 10, 10])).toBe(1)
  })

  it('无交集为 0', () => {
    expect(iou([0, 0, 10, 10], [20, 20, 30, 30])).toBe(0)
  })

  it('包含关系按面积比计算', () => {
    expect(iou([0, 0, 10, 10], [2, 2, 6, 6])).toBeCloseTo(16 / 100, 10)
  })

  it('部分重叠计算正确', () => {
    expect(iou([0, 0, 10, 10], [5, 0, 15, 10])).toBeCloseTo(50 / 150, 10)
  })

  it('只有一条边相邻时交集面积为 0', () => {
    expect(iou([0, 0, 10, 10], [10, 0, 20, 10])).toBe(0)
  })

  it('零面积框返回 0', () => {
    expect(iou([5, 5, 5, 5], [0, 0, 10, 10])).toBe(0)
  })

  it('只有角点接触时为 0', () => {
    expect(iou([0, 0, 10, 10], [10, 10, 20, 20])).toBe(0)
  })

  it('一大一小部分重叠', () => {
    const a: Box = [0, 0, 20, 20]
    const b: Box = [10, 10, 40, 40]
    expect(iou(a, b)).toBeCloseTo(100 / (400 + 900 - 100), 10)
  })
})

describe('线段与自相交', () => {
  it('识别交叉、端点接触和不交叉', () => {
    expect(
      segmentsIntersect(
        { x: 0, y: 0 },
        { x: 10, y: 10 },
        { x: 0, y: 10 },
        { x: 10, y: 0 },
      ),
    ).toBe(true)
    expect(
      segmentsIntersect(
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 0 },
        { x: 20, y: 0 },
      ),
    ).toBe(true)
    expect(
      segmentsIntersect(
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 0, y: 1 },
        { x: 10, y: 1 },
      ),
    ).toBe(false)
  })

  it('识别蝴蝶结多边形', () => {
    expect(
      polygonSelfIntersects([
        { x: 0, y: 0 },
        { x: 100, y: 100 },
        { x: 0, y: 100 },
        { x: 100, y: 0 },
      ]),
    ).toBe(true)
    expect(polygonSelfIntersects(square)).toBe(false)
  })

  it('绘制过程中只有新边与旧边交叉才算', () => {
    expect(
      newEdgeCrossesPolyline([
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 100 },
        { x: 0, y: 100 },
        { x: 0, y: 50 },
      ]),
    ).toBe(false)
    expect(
      newEdgeCrossesPolyline([
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 100 },
        { x: 0, y: 100 },
        { x: 100, y: -20 },
      ]),
    ).toBe(true)
    expect(
      newEdgeCrossesPolyline([
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 100 },
        { x: 0, y: 100 },
        { x: 50, y: 50 },
      ]),
    ).toBe(false)
  })
})

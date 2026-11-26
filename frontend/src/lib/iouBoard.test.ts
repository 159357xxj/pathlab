// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-26，R6B
import { describe, expect, it } from 'vitest'

import { iou, polygonSignedArea } from './geometry'
import {
  IOU_BOARD_HEIGHT,
  IOU_BOARD_WIDTH,
  IOU_FIXED_BOX,
  IOU_INITIAL_BOX,
  boxCorners,
  boxIntersection,
  clampBoxToBoard,
  closedPath,
  intersectionArea,
  moveBoxBy,
  offsetClosedLoop,
  resizeBox,
  unionArea,
  unionOutline,
} from './iouBoard'

const BOARD = { width: 640, height: 400 }

describe('IoU 画板几何', () => {
  it('交集矩形与面积和其它函数一致', () => {
    expect(boxIntersection([0, 0, 10, 10], [5, 5, 20, 20])).toEqual([5, 5, 10, 10])
    expect(boxIntersection([0, 0, 10, 10], [10, 0, 20, 10])).toBeNull()
    expect(intersectionArea([0, 0, 10, 10], [5, 0, 15, 10])).toBeCloseTo(50, 10)
    expect(intersectionArea([0, 0, 10, 10], [20, 20, 30, 30])).toBe(0)
  })

  it('并集面积与 iou() 的并集定义一致', () => {
    const a: [number, number, number, number] = [100, 80, 300, 280]
    const b: [number, number, number, number] = [190, 150, 380, 330]
    const inter = intersectionArea(a, b)
    const union = unionArea(a, b)
    expect(union).toBeCloseTo(40000 + 34200 - inter, 10)
    expect(inter / union).toBeCloseTo(iou(a, b), 10)
  })

  it('不相交时给出两条闭合轮廓', () => {
    const loops = unionOutline([0, 0, 10, 10], [20, 0, 30, 10])
    expect(loops).toHaveLength(2)
    for (const loop of loops) {
      expect(loop).toHaveLength(4)
    }
  })

  it('完全重合时只有一条轮廓', () => {
    const loops = unionOutline([0, 0, 10, 10], [0, 0, 10, 10])
    expect(loops).toHaveLength(1)
    expect(loops[0]).toHaveLength(4)
  })

  it('一方包含另一方时只画外框', () => {
    const loops = unionOutline([0, 0, 100, 100], [20, 20, 40, 40])
    expect(loops).toHaveLength(1)
    expect(loops[0]).toHaveLength(4)
    expect(Math.max(...loops[0].map((point) => point.x))).toBe(100)
  })

  it('部分重合时外轮廓是 8 个点的阶梯形', () => {
    // 两个等大的框只沿对角线错开：并集是 8 个点的阶梯形。
    const loops = unionOutline([0, 0, 100, 100], [50, 50, 150, 150])
    expect(loops).toHaveLength(1)
    expect(loops[0]).toHaveLength(8)
    expect(Math.min(...loops[0].map((point) => point.x))).toBe(0)
    expect(Math.max(...loops[0].map((point) => point.x))).toBe(150)
  })

  it('同一水平线上错开时并集就是一个矩形', () => {
    const loops = unionOutline([0, 0, 100, 100], [50, 0, 150, 100])
    expect(loops).toHaveLength(1)
    expect(loops[0]).toHaveLength(4)
  })

  it('十字形重合时外轮廓是一条 12 个点的环', () => {
    // A 扁而宽，B 窄而高：并集是十字形，仍应是一条闭合轮廓。
    const loops = unionOutline([0, 40, 200, 120], [60, 0, 140, 200])
    expect(loops).toHaveLength(1)
    expect(loops[0]).toHaveLength(12)
  })

  it('闭合路径的 d 属性以 M 开头、以 Z 结尾', () => {
    const d = closedPath([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
    ])
    expect(d.startsWith('M 0 0')).toBe(true)
    expect(d.endsWith('Z')).toBe(true)
  })

  it('平移不会把框移出画板', () => {
    const box: [number, number, number, number] = [600, 350, 640, 400]
    const moved = moveBoxBy(box, 100, 100, BOARD.width, BOARD.height)
    expect(moved).toEqual([600, 350, 640, 400])
    const left = moveBoxBy([10, 10, 50, 50], -100, -100, BOARD.width, BOARD.height)
    expect(left).toEqual([0, 0, 40, 40])
  })

  it('缩放保证最小边长和画板边界', () => {
    const box: [number, number, number, number] = [100, 100, 200, 200]
    const shrink = resizeBox(box, 'se', { x: 110, y: 110 }, BOARD.width, BOARD.height, 40)
    expect(shrink).toEqual([100, 100, 140, 140])

    const grow = resizeBox(box, 'nw', { x: -50, y: -50 }, BOARD.width, BOARD.height, 40)
    expect(grow).toEqual([0, 0, 200, 200])

    const far = resizeBox(box, 'se', { x: 900, y: 900 }, BOARD.width, BOARD.height, 40)
    expect(far[2]).toBe(BOARD.width)
    expect(far[3]).toBe(BOARD.height)
  })

  it('clampBoxToBoard 把超出的框截回画板', () => {
    expect(clampBoxToBoard([-20, -10, 100, 60], BOARD.width, BOARD.height)).toEqual([
      0, 0, 120, 70,
    ])
    expect(clampBoxToBoard([0, 0, 900, 900], BOARD.width, BOARD.height)).toEqual([
      0, 0, 640, 400,
    ])
  })

  it('四个角的位置与框的坐标一致', () => {
    expect(boxCorners([10, 20, 30, 50])).toEqual({
      nw: { x: 10, y: 20 },
      ne: { x: 30, y: 20 },
      sw: { x: 10, y: 50 },
      se: { x: 30, y: 50 },
    })
  })

  it('初始蓝框的 IoU 略低于 0.5，两个框都在画板内', () => {
    const initial = iou(IOU_FIXED_BOX, IOU_INITIAL_BOX)
    expect(initial).toBeGreaterThan(0.3)
    expect(initial).toBeLessThan(0.5)
    for (const box of [IOU_FIXED_BOX, IOU_INITIAL_BOX]) {
      expect(box[0]).toBeGreaterThanOrEqual(0)
      expect(box[1]).toBeGreaterThanOrEqual(0)
      expect(box[2]).toBeLessThanOrEqual(IOU_BOARD_WIDTH)
      expect(box[3]).toBeLessThanOrEqual(IOU_BOARD_HEIGHT)
    }
  })

  it('并集轮廓向外扩 delta 时变大而不是变小', () => {
    const loops = unionOutline([100, 100, 200, 200], [150, 150, 250, 250])
    expect(loops).toHaveLength(1)
    const outer = offsetClosedLoop(loops[0], 4)
    const xs = outer.map((point) => point.x)
    const ys = outer.map((point) => point.y)
    expect(Math.min(...xs)).toBe(96)
    expect(Math.max(...xs)).toBe(254)
    expect(Math.min(...ys)).toBe(96)
    expect(Math.max(...ys)).toBe(254)
    expect(Math.abs(polygonSignedArea(outer))).toBeGreaterThan(
      Math.abs(polygonSignedArea(loops[0])),
    )
  })

  it('外扩后的轮廓仍是直角多边形，不会出现斜边', () => {
    const loops = unionOutline([0, 40, 200, 120], [60, 0, 140, 200])
    const outer = offsetClosedLoop(loops[0], 3)
    expect(outer).toHaveLength(12)
    outer.forEach((point, index) => {
      const next = outer[(index + 1) % outer.length]
      expect(
        point.x === next.x || point.y === next.y,
        `第 ${index} 段不是水平或垂直的`,
      ).toBe(true)
    })
  })
})
// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R3A
import { describe, expect, it } from 'vitest'

import sharedCases from '../../../shared/occupancy_cases.json'
import { judgeOccupancy, polygonProblem } from './occupancy'
import type { OccupancyStatus } from './status'

interface SharedCase {
  name: string
  box: [number, number, number, number]
  polygons: Array<Array<[number, number]>>
  class_name: string
  expected_status: OccupancyStatus
  expected_overlap_ratio: number
}

const cases = sharedCases as SharedCase[]

describe('共享占用用例（shared/occupancy_cases.json）', () => {
  it('用例文件至少包含 14 条', () => {
    expect(cases.length).toBeGreaterThanOrEqual(14)
  })

  it.each(cases)('$name', (testCase) => {
    const result = judgeOccupancy(testCase.box, testCase.polygons, testCase.class_name)
    expect(result.status).toBe(testCase.expected_status)
    expect(Math.abs(result.overlap_ratio - testCase.expected_overlap_ratio)).toBeLessThanOrEqual(
      0.001,
    )
  })
})

describe('占用判断原因文案', () => {
  it('没有多边形时未判定', () => {
    const result = judgeOccupancy([10, 10, 50, 50], [], 'bicycle')
    expect(result.status).toBe('undetermined')
    expect(result.reason).toBe('尚未标注盲道区域')
    expect(result.overlap_ratio).toBe(0)
  })

  it('接地点在盲道内时疑似占用', () => {
    const result = judgeOccupancy(
      [30, 20, 70, 60],
      [[[0, 0], [100, 0], [100, 100], [0, 100]]],
      'bicycle',
    )
    expect(result.status).toBe('suspected')
    expect(result.reason).toBe('底边中心点位于盲道区域内')
    expect(result.ground_point).toEqual([50, 60])
  })

  it('接地点在外但重叠达到 20% 时需人工复核', () => {
    const result = judgeOccupancy(
      [25, 50, 65, 80],
      [[[0, 0], [40, 0], [40, 100], [0, 100]]],
      'car',
    )
    expect(result.status).toBe('review')
    expect(result.reason).toBe('检测框与盲道重叠 38%，但接地点在盲道外')
  })

  it('行人追加临时经过说明', () => {
    const result = judgeOccupancy(
      [20, 20, 60, 60],
      [[[0, 0], [100, 0], [100, 100], [0, 100]]],
      'person',
    )
    expect(result.reason.endsWith('（行人多为临时经过）')).toBe(true)
  })
})

describe('多边形合法性', () => {
  it('蝴蝶结自交会被拒绝', () => {
    const problem = polygonProblem([
      { x: 0, y: 0 },
      { x: 100, y: 100 },
      { x: 0, y: 100 },
      { x: 100, y: 0 },
    ])
    expect(problem).toBe('盲道区域的边线不能交叉')
  })

  it('正常四边形可以参与判断', () => {
    expect(
      polygonProblem([
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 100 },
        { x: 0, y: 100 },
      ]),
    ).toBeNull()
  })
})

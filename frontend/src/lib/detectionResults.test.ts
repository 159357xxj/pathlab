// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-22，R3B
import { describe, expect, it } from 'vitest'

import type { DetectionTarget, TrackPolygon } from '../store/caseStore'
import {
  applyLiveOccupancy,
  sortDetections,
  summarizeDetections,
} from './detectionResults'

function target(
  id: string,
  confidence: number,
  status: DetectionTarget['status'],
): DetectionTarget {
  return {
    id,
    class_name: 'bicycle',
    label_zh: '自行车',
    confidence,
    box: [30, 20, 70, 60],
    ground_point: [50, 60],
    overlap_ratio: 0,
    status,
    reason: '测试',
  }
}

const square: TrackPolygon = {
  id: 'polygon-1',
  points: [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 100, y: 100 },
    { x: 0, y: 100 },
  ],
}

describe('检测结果的实时占用重算', () => {
  it('盲道变化时用同一份检测框重新判断，不改变置信度', () => {
    const initial = [target('d1', 0.82, 'clear')]
    const covered = applyLiveOccupancy(initial, [square])
    expect(covered[0].status).toBe('suspected')
    expect(covered[0].confidence).toBe(0.82)
    expect(covered[0].reason).toContain('底边中心点')

    const away: TrackPolygon = {
      id: 'polygon-2',
      points: [
        { x: 150, y: 150 },
        { x: 200, y: 150 },
        { x: 200, y: 200 },
        { x: 150, y: 200 },
      ],
    }
    const moved = applyLiveOccupancy(initial, [away])
    expect(moved[0].status).toBe('clear')
  })

  it('清空盲道后全部变为未判定', () => {
    const result = applyLiveOccupancy([target('d1', 0.7, 'suspected')], [])
    expect(result[0].status).toBe('undetermined')
    expect(result[0].reason).toBe('尚未标注盲道区域')
  })
})

describe('筛选、排序与统计', () => {
  it('只统计阈值以上，按状态和置信度排序', () => {
    const detections = [
      target('d1', 0.61, 'clear'),
      target('d2', 0.93, 'suspected'),
      target('d3', 0.74, 'review'),
      target('d4', 0.41, 'undetermined'),
      target('d5', 0.51, 'suspected'),
    ]
    const summary = summarizeDetections(detections, 0.5)

    expect(summary.total).toBe(5)
    expect(summary.visible.map((item) => item.id)).toEqual(['d2', 'd5', 'd3', 'd1'])
    expect(summary.counts).toEqual({
      suspected: 2,
      review: 1,
      clear: 1,
      undetermined: 0,
    })
  })

  it('空结果显示四个 0', () => {
    const summary = summarizeDetections([], 0.25)
    expect(summary.visible).toEqual([])
    expect(summary.counts).toEqual({
      suspected: 0,
      review: 0,
      clear: 0,
      undetermined: 0,
    })
  })

  it('同状态按置信度降序，排序不修改原数组', () => {
    const detections = [
      target('low', 0.3, 'suspected'),
      target('high', 0.8, 'suspected'),
    ]
    expect(sortDetections(detections).map((item) => item.id)).toEqual(['high', 'low'])
    expect(detections.map((item) => item.id)).toEqual(['low', 'high'])
  })
})
// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R3A；修改：R3B 2026-11-22；修改：R5A 2026-11-24
import { beforeEach, describe, expect, it } from 'vitest'

import { DEFAULT_DISPLAY_THRESHOLD } from '../config/detection'
import { useCaseStore } from './caseStore'

const square = [
  { x: 10, y: 10 },
  { x: 110, y: 10 },
  { x: 110, y: 110 },
  { x: 10, y: 110 },
]

beforeEach(() => {
  useCaseStore.getState().clearCase()
  useCaseStore.getState().setThreshold(DEFAULT_DISPLAY_THRESHOLD)
})

describe('当前案例状态', () => {
  it('默认显示阈值为 0.25，图层默认开启', () => {
    const state = useCaseStore.getState()
    expect(state.threshold).toBe(0.25)
    expect(state.layers).toEqual({
      image: true,
      blindPath: true,
      detectionBoxes: true,
      analysisMarkers: true,
    })
  })

  it('AI 错误提示默认显示，载入新图片后恢复默认', () => {
    expect(useCaseStore.getState().showAiErrors).toBe(true)
    useCaseStore.getState().setShowAiErrors(false)
    expect(useCaseStore.getState().showAiErrors).toBe(false)
    useCaseStore.getState().setImage({
      source: 'upload',
      sampleId: null,
      imageUrl: 'blob:error-toggle',
      imageFile: null,
      imageWidth: 800,
      imageHeight: 600,
      imageName: 'toggle.jpg',
    })
    expect(useCaseStore.getState().showAiErrors).toBe(true)
  })

  it('载入新图片时清空旧多边形、检测结果和选择', () => {
    useCaseStore.getState().setImage({
      source: 'upload',
      sampleId: null,
      imageUrl: 'blob:test',
      imageFile: null,
      imageWidth: 800,
      imageHeight: 600,
      imageName: 'test.jpg',
    })
    useCaseStore.getState().startDrawing()
    useCaseStore.getState().addDraftPoint({ x: 1, y: 1 })
    useCaseStore.getState().setSelectedTarget('target-1')
    useCaseStore.getState().setThreshold(0.6)
    useCaseStore.getState().setImage({
      source: 'upload',
      sampleId: null,
      imageUrl: 'blob:test-2',
      imageFile: null,
      imageWidth: 400,
      imageHeight: 300,
      imageName: 'test-2.jpg',
    })

    const state = useCaseStore.getState()
    expect(state.imageWidth).toBe(400)
    expect(state.polygons).toEqual([])
    expect(state.draftPoints).toEqual([])
    expect(state.detections).toBeNull()
    expect(state.selectedTargetId).toBeNull()
    expect(state.threshold).toBe(DEFAULT_DISPLAY_THRESHOLD)
  })

  it('阈值限制在 0.05 到 0.95，写入结果时清空画布选择', () => {
    useCaseStore.getState().setThreshold(0)
    expect(useCaseStore.getState().threshold).toBe(0.05)
    useCaseStore.getState().setThreshold(1)
    expect(useCaseStore.getState().threshold).toBe(0.95)
    useCaseStore.getState().setSelectedTarget('target-1')
    useCaseStore.getState().setHoveredTarget('target-1')
    useCaseStore.getState().setDetections([])
    expect(useCaseStore.getState().selectedTargetId).toBeNull()
    expect(useCaseStore.getState().hoveredTargetId).toBeNull()
  })

  it('闭合至少三个点的多边形并选中它', () => {
    useCaseStore.getState().startDrawing()
    for (const point of square.slice(0, 3)) {
      useCaseStore.getState().addDraftPoint(point)
    }
    expect(useCaseStore.getState().finishDrawing()).toBe('created')

    const state = useCaseStore.getState()
    expect(state.polygons).toHaveLength(1)
    expect(state.polygons[0].points).toHaveLength(3)
    expect(state.isDrawing).toBe(false)
    expect(state.editingPolygonId).toBe(state.polygons[0].id)
  })

  it('少于三个点不能闭合', () => {
    useCaseStore.getState().startDrawing()
    useCaseStore.getState().addDraftPoint({ x: 0, y: 0 })
    useCaseStore.getState().addDraftPoint({ x: 10, y: 0 })
    expect(useCaseStore.getState().finishDrawing()).toBe('too-few')
    expect(useCaseStore.getState().polygons).toHaveLength(0)
  })

  it('自交的一笔不能完成', () => {
    useCaseStore.getState().startDrawing()
    for (const point of [
      { x: 0, y: 0 },
      { x: 100, y: 100 },
      { x: 0, y: 100 },
      { x: 100, y: 0 },
    ]) {
      useCaseStore.getState().addDraftPoint(point)
    }
    expect(useCaseStore.getState().finishDrawing()).toBe('crossing')
    expect(useCaseStore.getState().polygons).toHaveLength(0)
  })

  it('拖动顶点会导致交叉时不更新', () => {
    useCaseStore.getState().startDrawing()
    for (const point of square) {
      useCaseStore.getState().addDraftPoint(point)
    }
    useCaseStore.getState().finishDrawing()
    const polygon = useCaseStore.getState().polygons[0]

    expect(useCaseStore.getState().moveVertex(polygon.id, 0, { x: 150, y: 60 })).toBe(
      'crossing',
    )
    expect(useCaseStore.getState().polygons[0].points[0]).toEqual({ x: 10, y: 10 })

    expect(useCaseStore.getState().moveVertex(polygon.id, 0, { x: 20, y: 20 })).toBe('ok')
    expect(useCaseStore.getState().polygons[0].points[0]).toEqual({ x: 20, y: 20 })
  })

  it('撤销先删顶点，再删最后一个区域', () => {
    useCaseStore.getState().startDrawing()
    useCaseStore.getState().addDraftPoint({ x: 0, y: 0 })
    useCaseStore.getState().addDraftPoint({ x: 10, y: 0 })
    expect(useCaseStore.getState().undo()).toBe('point')
    expect(useCaseStore.getState().draftPoints).toHaveLength(1)

    useCaseStore.getState().cancelDrawing()
    useCaseStore.getState().startDrawing()
    for (const point of square) {
      useCaseStore.getState().addDraftPoint(point)
    }
    useCaseStore.getState().finishDrawing()
    expect(useCaseStore.getState().undo()).toBe('polygon')
    expect(useCaseStore.getState().polygons).toHaveLength(0)
  })
})

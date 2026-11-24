// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-24，R5A；修改：R5A-fix1 2026-11-24
import { describe, expect, it } from 'vitest'

import {
  placeKnowledgeCard,
  rectsOverlap,
  type ScreenRect,
} from './knowledgeCardPlacement'

const canvas = { width: 900, height: 600 }
const size = { width: 300, height: 180 }

function placement(target: ScreenRect, obstacles: ScreenRect[] = []) {
  return placeKnowledgeCard({ target, canvas, size, obstacles })
}

describe('知识点卡片定位', () => {
  it('优先放在空间更大的一侧，且不压住目标框', () => {
    const target = { left: 180, top: 210, right: 360, bottom: 390 }
    const result = placement(target)
    const rect = {
      left: result.left,
      top: result.top,
      right: result.left + result.width,
      bottom: result.top + result.height,
    }
    expect(result.side).toBe('right')
    expect(rectsOverlap(rect, target)).toBe(false)
    expect(result.left).toBeGreaterThanOrEqual(0)
    expect(result.top).toBeGreaterThanOrEqual(0)
    expect(rect.right).toBeLessThanOrEqual(canvas.width)
    expect(rect.bottom).toBeLessThanOrEqual(canvas.height)
  })

  it('右侧放不下时改到左侧', () => {
    const target = { left: 560, top: 210, right: 840, bottom: 390 }
    const result = placement(target)
    expect(result.side).toBe('left')
    expect(result.left + result.width).toBeLessThanOrEqual(target.left)
  })

  it('避开其他目标框，不把卡片叠在另一枚检测框上', () => {
    const target = { left: 360, top: 200, right: 520, bottom: 360 }
    const other = { left: 548, top: 180, right: 880, bottom: 390 }
    const result = placement(target, [other])
    const rect = {
      left: result.left,
      top: result.top,
      right: result.left + result.width,
      bottom: result.top + result.height,
    }
    expect(rectsOverlap(rect, other)).toBe(false)
    expect(rectsOverlap(rect, target)).toBe(false)
  })

  it('画布再小也把卡片留在可见范围内', () => {
    const result = placeKnowledgeCard({
      target: { left: 70, top: 100, right: 230, bottom: 260 },
      canvas: { width: 600, height: 420 },
      size: { width: 300, height: 220 },
      obstacles: [],
    })
    expect(result.fallback).toBe(false)
    expect(result.left).toBeGreaterThanOrEqual(0)
    expect(result.top).toBeGreaterThanOrEqual(0)
    expect(result.left + result.width).toBeLessThanOrEqual(600)
    expect(result.top + result.height).toBeLessThanOrEqual(420)
  })

  it('目标大到画布放不下时标为后备布局，仍不压目标框', () => {
    const target = { left: 40, top: 20, right: 760, bottom: 520 }
    const result = placement(target)
    const rect = {
      left: result.left,
      top: result.top,
      right: result.left + result.width,
      bottom: result.top + result.height,
    }
    expect(result.fallback).toBe(true)
    expect(rectsOverlap(rect, target)).toBe(false)
  })
})
// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-26，R6B；修改：R7-fix1 2026-11-28
import { describe, expect, it } from 'vitest'

import { iou } from '../lib/geometry'
import { unionArea } from '../lib/iouBoard'
import { iouChallengeItems, iouChallenges } from './iouChallenges'
import { iouChallengesSchema } from './iouChallengeSchema'

describe('挑战二的框数据', () => {
  it('通过 schema，draft 是 true 或 false，四组框都还在', () => {
    expect(typeof iouChallengesSchema.parse(iouChallenges).draft).toBe('boolean')
    expect(iouChallengeItems).toHaveLength(4)
  })

  it('定稿（draft: false）也能通过，组数、坐标和 designIou 约束不变', () => {
    const raw = iouChallenges as unknown as Record<string, unknown>
    expect(iouChallengesSchema.safeParse({ ...raw, draft: false }).success).toBe(true)
    const items = iouChallenges.items
    expect(
      iouChallengesSchema.safeParse({ ...raw, draft: false, items: items.slice(0, 3) })
        .success,
    ).toBe(false)
    expect(
      iouChallengesSchema.safeParse({
        ...raw,
        draft: false,
        items: [{ ...items[0], designIou: 1.5 }, ...items.slice(1)],
      }).success,
    ).toBe(false)
  })

  it('每组的实际 IoU 与自己标注的 designIou 相差不超过 0.02', () => {
    for (const item of iouChallengeItems) {
      const actual = iou(item.boxA, item.boxB)
      expect(
        Math.abs(actual - item.designIou),
        `${item.id} 的 designIou 是 ${item.designIou}，实际算出来是 ${actual.toFixed(4)}`,
      ).toBeLessThanOrEqual(0.02)
    }
  })

  it('四组大致覆盖 0.15、0.35、0.55、0.8 四档', () => {
    const targets = [0.15, 0.35, 0.55, 0.8]
    iouChallengeItems.forEach((item, index) => {
      const actual = iou(item.boxA, item.boxB)
      expect(
        Math.abs(actual - targets[index]),
        `${item.id} 应接近 ${targets[index]}，实际 ${actual.toFixed(4)}`,
      ).toBeLessThanOrEqual(0.03)
    })
  })

  it('IoU 按从难到易递增，且都用同一个固定的黄框', () => {
    const values = iouChallengeItems.map((item) => iou(item.boxA, item.boxB))
    for (let index = 1; index < values.length; index += 1) {
      expect(values[index]).toBeGreaterThan(values[index - 1])
    }
    for (const item of iouChallengeItems) {
      expect(item.boxA).toEqual(iouChallengeItems[0].boxA)
    }
  })

  it('每组的框都在 640×400 画板内，且并集面积大于 0', () => {
    for (const item of iouChallengeItems) {
      for (const box of [item.boxA, item.boxB]) {
        const [x1, y1, x2, y2] = box
        expect(x1).toBeGreaterThanOrEqual(0)
        expect(y1).toBeGreaterThanOrEqual(0)
        expect(x2).toBeLessThanOrEqual(640)
        expect(y2).toBeLessThanOrEqual(400)
        expect(x2).toBeGreaterThan(x1)
        expect(y2).toBeGreaterThan(y1)
      }
      expect(unionArea(item.boxA, item.boxB)).toBeGreaterThan(0)
    }
  })
})
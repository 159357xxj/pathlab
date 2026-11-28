// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R7-fix1
import { describe, expect, it } from 'vitest'

import rawChallenges from '../content/iou_challenges.json'
import { iou } from './geometry'
import { IOU_BOARD_HEIGHT, IOU_BOARD_WIDTH } from './iouBoard'
import {
  IOU_CHALLENGE_BOARD,
  IOU_DESIGN_TOLERANCE,
  checkIouChallenges,
} from './iouChallengeValidation'

const current = rawChallenges as unknown as {
  draft: boolean
  note: string
  items: Array<{
    id: string
    caption: string
    boxA: [number, number, number, number]
    boxB: [number, number, number, number]
    designIou: number
  }>
}

describe('iou_challenges.json 内容检查', () => {
  it('画板常量与 lib/iouBoard.ts 一致', () => {
    expect(IOU_CHALLENGE_BOARD.width).toBe(IOU_BOARD_WIDTH)
    expect(IOU_CHALLENGE_BOARD.height).toBe(IOU_BOARD_HEIGHT)
  })

  it('当前文件通过检查', () => {
    expect(checkIouChallenges(current)).toEqual([])
  })

  it('designIou 与坐标算出的实际 IoU 不一致时报错并给出实际值', () => {
    const items = current.items.map((item, index) =>
      index === 1 ? { ...item, designIou: 0.9 } : item,
    )
    const errors = checkIouChallenges({ ...current, items })
    expect(errors.length).toBeGreaterThan(0)
    const message = errors.join('\n')
    expect(message).toContain(current.items[1].id)
    expect(message).toContain('designIou')
    expect(message).toContain(iou(current.items[1].boxA, current.items[1].boxB).toFixed(4))
  })

  it('框超出 640×400 画板、或右不大于左时报错', () => {
    const outside = current.items.map((item, index) =>
      index === 0 ? { ...item, boxB: [600, 80, 700, 280] as [number, number, number, number] } : item,
    )
    expect(checkIouChallenges({ ...current, items: outside }).join('\n')).toContain(
      '超出 640×400',
    )

    const reversed = current.items.map((item, index) =>
      index === 0 ? { ...item, boxB: [248, 80, 100, 280] as [number, number, number, number] } : item,
    )
    expect(checkIouChallenges({ ...current, items: reversed }).join('\n')).toContain(
      '右 > 左',
    )
  })

  it('组数不是 4、designIou 越界、字段写错都会被 schema 拦下', () => {
    expect(
      checkIouChallenges({ ...current, items: current.items.slice(0, 3) }).join('\n'),
    ).toContain('4 组框')
    expect(
      checkIouChallenges({
        ...current,
        items: [{ ...current.items[0], designIou: 1.5 }, ...current.items.slice(1)],
      }).join('\n'),
    ).toContain('不能大于 1')
    expect(
      checkIouChallenges({
        ...current,
        items: [{ ...current.items[0], caption: '' }, ...current.items.slice(1)],
      }).length,
    ).toBeGreaterThan(0)
  })

  it('允许误差写在常量里，阈值以内通过、超出报错', () => {
    expect(IOU_DESIGN_TOLERANCE).toBe(0.02)
    const actual = iou(current.items[0].boxA, current.items[0].boxB)
    const within = current.items.map((item, index) =>
      index === 0 ? { ...item, designIou: actual + 0.019 } : item,
    )
    expect(checkIouChallenges({ ...current, items: within })).toEqual([])

    const beyond = current.items.map((item, index) =>
      index === 0 ? { ...item, designIou: actual + 0.05 } : item,
    )
    expect(checkIouChallenges({ ...current, items: beyond }).length).toBeGreaterThan(0)
  })
})
// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-26，R6A-fix1
import { describe, expect, it } from 'vitest'

import { pointInPolygon } from './geometry'
import { PERSPECTIVE_DIAGRAM } from './perspectiveDiagram'

describe('透视示意图几何', () => {
  it('红点（近似接地点）确实在盲道外', () => {
    expect(
      pointInPolygon(
        PERSPECTIVE_DIAGRAM.approximateGround,
        PERSPECTIVE_DIAGRAM.polygon,
      ),
    ).toBe(false)
  })

  it('绿点（真实接触位置）确实在盲道内', () => {
    expect(
      pointInPolygon(
        PERSPECTIVE_DIAGRAM.trueContact,
        PERSPECTIVE_DIAGRAM.polygon,
      ),
    ).toBe(true)
  })

  it('红点是检测框底边中心，两个点高度一致', () => {
    const box = PERSPECTIVE_DIAGRAM.detectionBox
    expect(PERSPECTIVE_DIAGRAM.approximateGround.x).toBe(box.x + box.width / 2)
    expect(PERSPECTIVE_DIAGRAM.approximateGround.y).toBe(box.y + box.height)
    expect(PERSPECTIVE_DIAGRAM.trueContact.y).toBe(
      PERSPECTIVE_DIAGRAM.approximateGround.y,
    )
  })
})
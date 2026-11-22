// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-22，R3B
import { describe, expect, it } from 'vitest'

import { orientationLogMessage, orientationMatches } from './image'

describe('图片方向尺寸核对', () => {
  it('浏览器与后端尺寸一致时不提示异常', () => {
    expect(orientationMatches({ width: 600, height: 800 }, { width: 600, height: 800 })).toBe(
      true,
    )
    expect(
      orientationLogMessage({ width: 600, height: 800 }, { width: 600, height: 800 }),
    ).toContain('浏览器显示 600×800，后端返回 600×800')
  })

  it('宽高互换时判定不一致', () => {
    const browser = { width: 600, height: 800 }
    const backend = { width: 800, height: 600 }
    expect(orientationMatches(browser, backend)).toBe(false)
    expect(orientationLogMessage(browser, backend)).toContain('方向可能不一致')
  })
})
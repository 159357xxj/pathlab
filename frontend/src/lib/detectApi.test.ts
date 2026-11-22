// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-22，R3B
import { describe, expect, it } from 'vitest'

import { detectErrorForStatus } from './detectApi'

describe('检测失败的分类提示', () => {
  it.each([
    [413, 'too-large', '10MB'],
    [400, 'bad-request', 'JPG 或 PNG'],
    [422, 'bad-polygons', '盲道'],
    [503, 'unavailable', '模型'],
  ] as const)('%i 给出独立的中文提示', (status, kind, keyword) => {
    const error = detectErrorForStatus(status)
    expect(error.kind).toBe(kind)
    expect(error.title).toContain(String(status))
    expect(error.message).toContain(keyword)
  })

  it('未知状态按通用失败处理', () => {
    const error = detectErrorForStatus(500)
    expect(error.kind).toBe('server')
    expect(error.message).toContain('稍后重试')
  })
})
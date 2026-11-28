// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R7-fix1
import { describe, expect, it } from 'vitest'

import { decodeHashId, hasHashId } from './safeHash'

describe('锚点安全解析', () => {
  it('正常锚点照常解码，支持中文和百分号编码', () => {
    expect(decodeHashId('#quiz')).toBe('quiz')
    expect(decodeHashId('#%E6%8A%BD%E9%AA%8C')).toBe('抽验')
    expect(decodeHashId('#iou')).toBe('iou')
  })

  it('残缺百分号编码不抛异常，退回原文', () => {
    // 浏览器里 /learn#%E0%A4%A 会让 decodeURIComponent 抛 URIError。
    expect(() => decodeHashId('#%E0%A4%A')).not.toThrow()
    expect(decodeHashId('#%E0%A4%A')).toBe('%E0%A4%A')
    expect(decodeHashId('#%')).toBe('%')
    expect(decodeHashId('#%E0%')).toBe('%E0%')
  })

  it('只有 # 或没有 # 都算没有锚点', () => {
    expect(decodeHashId('#')).toBe('')
    expect(decodeHashId('')).toBe('')
    expect(hasHashId('#')).toBe(false)
    expect(hasHashId('')).toBe(false)
    expect(hasHashId('#steps')).toBe(true)
    expect(hasHashId('#%E0%A4%A')).toBe(true)
  })
})
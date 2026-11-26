// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-26，R6A-fix1
import { describe, expect, it } from 'vitest'

import { detectionSourceKind } from './detectionSource'

describe('检测结果来源判断', () => {
  it('占位示例标记为教学示意，不冒充模型输出', () => {
    expect(detectionSourceKind('sample', { placeholder: true })).toBe(
      'placeholder',
    )
  })

  it('非占位预设示例是预存的模型输出', () => {
    expect(detectionSourceKind('sample', { placeholder: false })).toBe('stored')
  })

  it('上传图片的最近一次识别是模型真实输出', () => {
    expect(detectionSourceKind('upload', null)).toBe('uploaded')
  })
})
// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-22，R4A-fix1
import { describe, expect, it } from 'vitest'

import rawContent from './sampleErrorMessages.json'
import {
  renderSampleIssue,
  sampleIssueLabel,
} from './sampleErrorContent'

describe('预设示例错误说明内容', () => {
  it('内容文件标为草稿，且所有错误类型都有中文标签与模板', () => {
    expect(rawContent.draft).toBe(true)
    for (const key of [
      'false_positive',
      'missed',
      'unknown_class',
      'not_displayed',
      'offset',
      'wrong_class',
      'occupancy',
    ] as const) {
      expect(sampleIssueLabel(key)).not.toHaveLength(0)
      expect(renderSampleIssue(key, {})).not.toHaveLength(0)
    }
  })

  it('偏移模板使用同一 IoU 配置并插入数值', () => {
    const text = renderSampleIssue('offset', { iou: '0.32', matchIou: '0.5' })
    expect(text).toContain('0.32')
    expect(text).toContain('0.5')
  })

  it('模型不认识的物体和网站未展示的类别使用不同解释', () => {
    const unknown = renderSampleIssue('unknown_class', {
      label: '锥桶',
      note: '锥桶立在盲道中间',
    })
    const filtered = renderSampleIssue('not_displayed', {
      label: '猫',
      note: '猫在盲道边',
    })
    expect(unknown).toContain('不在 COCO 80 类里')
    expect(filtered).toContain('网站只展示')
    expect(filtered).not.toContain('不在 COCO 80 类里')
  })
})
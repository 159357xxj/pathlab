// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-26，R6A
import { describe, expect, it } from 'vitest'

import { fillLessonText, lessons } from './lessons'
import { lessonContentSchema } from './lessonSchema'

describe('教学页文案', () => {
  it('通过 schema 且标记为草稿', () => {
    expect(lessonContentSchema.parse(lessons).draft).toBe(true)
  })

  it('六节目录与三步完整讲解都存在', () => {
    expect(Object.keys(lessons.sections)).toEqual([
      'steps',
      'threshold',
      'polygon',
      'iou',
      'errors',
      'quiz',
    ])
    expect(lessons.sections.steps.steps).toHaveLength(5)
    expect(lessons.sections.polygon.ruleSteps).toHaveLength(3)
  })

  it('固定阈值说明与本轮要求一致', () => {
    expect(lessons.sections.threshold.fixedNote).toBe(
      '滑块只是筛选本次识别的结果，不会重新运行模型；模型本次没有检出的物体，调低阈值也不会出现。',
    )
  })

  it('只替换已知占位符', () => {
    expect(fillLessonText('共 {total} 个，{missing} 个', { total: 3 })).toBe(
      '共 3 个，{missing} 个',
    )
  })
})
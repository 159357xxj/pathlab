// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-26，R6A；修改：R6A-fix1 2026-11-26；修改：R6B 2026-11-26；修改：R7-fix1 2026-11-28
import { describe, expect, it } from 'vitest'

import { fillLessonText, lessons } from './lessons'
import { lessonContentSchema } from './lessonSchema'
import { ERROR_CASE_VALUES } from './schema'

describe('教学页文案', () => {
  it('通过 schema 且 draft 是 true 或 false', () => {
    const parsed = lessonContentSchema.parse(lessons)
    expect(typeof parsed.draft).toBe('boolean')
  })

  it('定稿（draft: false）也能通过，文案结构要求不变', () => {
    expect(lessonContentSchema.safeParse({ ...lessons, draft: false }).success).toBe(true)
    // 去掉必填文案仍然必须被拒绝，不能因为 draft 改了就不检查。
    const missingTitle = {
      ...lessons,
      draft: false,
      sections: {
        ...lessons.sections,
        quiz: { ...lessons.sections.quiz, title: '' },
      },
    }
    expect(lessonContentSchema.safeParse(missingTitle).success).toBe(false)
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

  it('图片输入说明以实测尺寸为准，不再声称固定方图', () => {
    expect(lessons.sections.steps.steps[0].body).toContain('矩形推理')
    expect(lessons.sections.steps.steps[0].body).not.toContain('补边成 640×640')
    expect(lessons.sections.steps.scalingExamples).toEqual([
      '1600×1200 → 640×480',
      '1200×1600 → 480×640',
      '640×640 → 640×640',
    ])
  })

  it('占位示例的来源文案明确标为教学示意', () => {
    expect(lessons.sections.steps.placeholderOutputNote).toContain('教学示意')
    expect(lessons.sections.steps.placeholderOutputNote).toContain('占位示例')
    expect(lessons.sections.steps.placeholderOutputNote).not.toContain(
      '模型真实输出',
    )
    expect(lessons.sections.steps.resultPlaceholder).toContain('教学示意')
    expect(lessons.sections.threshold.barsPlaceholder).toContain('教学示意')
    expect(lessons.sections.polygon.stagePlaceholder).toContain('教学示意')
    expect(lessons.page.thumbnailPlaceholderNote).not.toContain('模型真实输出')
  })

  it('透视说明与红点在外、绿点在内的图形关系一致', () => {
    expect(lessons.sections.polygon.diagramCaption).toContain('红点')
    expect(lessons.sections.polygon.diagramCaption).toContain('盲道外')
    expect(lessons.sections.polygon.diagramCaption).toContain('绿点')
    expect(lessons.sections.polygon.diagramCaption).toContain('盲道内')
  })

  it('只替换已知占位符', () => {
    expect(fillLessonText('共 {total} 个，{missing} 个', { total: 3 })).toBe(
      '共 3 个，{missing} 个',
    )
  })

  it('IoU 一节写清公式、0.5 刻度说明和两个用途', () => {
    expect(lessons.sections.iou.formula).toBe('IoU = 交集 ÷ 并集')
    expect(lessons.sections.iou.barMidLabel).toContain('0.5')
    expect(lessons.sections.iou.purposes).toHaveLength(2)
    expect(lessons.sections.iou.purposes[1].title).toContain('NMS')
    expect(lessons.sections.iou.schematicTag).toContain('教学示意')
  })

  it('错误案例一节的五种错误类型与示例数据定义的键一致', () => {
    expect(lessons.sections.errors.errorTypes.map((item) => item.type)).toEqual([
      ...ERROR_CASE_VALUES,
    ])
    expect(lessons.sections.errors.placeholderNotice).toContain('待补充真实案例')
  })
})
// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-25，R5B；修改：R5B-fix1 2026-11-25；修改：R7-fix1 2026-11-28
import { describe, expect, it } from 'vitest'

import rawTemplates from './feedback_templates.json'
import {
  feedbackNote,
  feedbackTemplate,
  feedbackTitle,
  renderFeedback,
  summaryFeedback,
  summaryFeedbackKey,
} from './feedbackTemplates'
import { feedbackTemplatesSchema } from './feedbackTemplateSchema'

const templates = feedbackTemplatesSchema.parse(rawTemplates)

describe('反馈语模板', () => {
  it('按题目类型、正确答案和学生对错取到非空模板', () => {
    for (const answer of ['right', 'offset', 'wrong_class', 'false_positive'] as const) {
      expect(feedbackTemplate('box', answer, true).length).toBeGreaterThan(0)
      expect(feedbackTemplate('box', answer, false).length).toBeGreaterThan(0)
    }
    for (const answer of ['yes', 'no', 'unsure'] as const) {
      expect(feedbackTemplate('occupancy', answer, true).length).toBeGreaterThan(0)
      expect(feedbackTemplate('occupancy', answer, false).length).toBeGreaterThan(0)
    }
  })

  it('标题和说明使用模板文件里的固定文案', () => {
    expect(feedbackTitle('studentRightAiRight')).toBe('判断正确！')
    expect(feedbackTitle('studentRightAiWrong')).toBe(
      '这次你比 AI 判断得更准！',
    )
    expect(feedbackTitle('studentWrongAiWrong')).toBe('你和 AI 都判断错了')
    expect(feedbackNote('missed')).toBe('AI 漏检了它。')
    expect(feedbackNote('aiAlsoWrong')).toBe('AI 在这里也判断错了。')
    expect(feedbackNote('noReason')).toContain('结合原图人工确认')
  })

  it.each(['yes', 'no', 'unsure'] as const)(
    '占用模板 %s 使用案例 reason，不编造接地点位置',
    (answer) => {
      const body = renderFeedback(feedbackTemplate('occupancy', answer, true), {
        label: '盆栽',
        reason: '组员现场确认：需要结合原图人工判断。',
        iou: '0.80',
      })
      expect(body).toContain('组员现场确认')
      expect(body).not.toContain('接地点')
      expect(body).not.toContain('压到盲道边缘')
    },
  )

  it('遮挡型 unsure 不写成“压到边缘、接地点在外”', () => {
    const body = renderFeedback(
      feedbackTemplate('occupancy', 'unsure', true),
      {
        label: '自行车',
        reason: '接地点被遮挡，无法确认是否在盲道内，需要人工复核。',
        iou: '0.91',
      },
    )
    expect(body).toContain('接地点被遮挡，无法确认是否在盲道内')
    expect(body).not.toContain('压到盲道边缘')
    expect(body).not.toContain('接地点在外')
  })

  it('总结页三种分支文案来自 JSON，组件只按分数选择', () => {
    expect(summaryFeedbackKey(5, 5)).toBe('allCorrect')
    expect(summaryFeedbackKey(4, 5)).toBe('mostCorrect')
    expect(summaryFeedbackKey(3, 5)).toBe('mostCorrect')
    expect(summaryFeedbackKey(2, 5)).toBe('needReview')
    expect(summaryFeedbackKey(0, 0)).toBe('needReview')
    expect(summaryFeedback('allCorrect')).toContain('全部答对')
    expect(summaryFeedback('mostCorrect')).toContain('大部分判断是对的')
    expect(summaryFeedback('needReview')).toContain('先看看知识点卡片')
  })

  it('替换 {label}、{reason}、{iou} 占位符', () => {
    const body = renderFeedback(
      'IoU {iou}；{label}；{reason}',
      { iou: '0.42', label: '自行车', reason: '车轮压在盲道上' },
    )
    expect(body).toBe('IoU 0.42；自行车；车轮压在盲道上')
  })

  it('不认识的占位符原样保留，交给 check:content 报错', () => {
    expect(renderFeedback('{unknown}', {})).toBe('{unknown}')
  })

  it('模板文件的 draft 是 true 或 false，定稿同样要满足结构要求', () => {
    expect(typeof templates.draft).toBe('boolean')
    const raw = templates as Record<string, unknown>
    expect(feedbackTemplatesSchema.safeParse({ ...raw, draft: false }).success).toBe(true)
    // draft 改成 false 之后，缺标题、占位空串仍然必须被拒绝。
    expect(
      feedbackTemplatesSchema.safeParse({
        ...raw,
        draft: false,
        titles: { ...templates.titles, studentRightAiRight: '' },
      }).success,
    ).toBe(false)
    expect(
      feedbackTemplatesSchema.safeParse({
        ...raw,
        draft: false,
        box: { ...templates.box, right: { studentRight: 'x'.repeat(91), studentWrong: 'x' } },
      }).success,
    ).toBe(false)
  })
})
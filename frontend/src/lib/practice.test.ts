// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-25，R5B；修改：R5B-fix1 2026-11-25；修改：R7 2026-11-28
import { describe, expect, it } from 'vitest'

import sample01Json from '../../public/samples/sample-01.json'
import sample02Json from '../../public/samples/sample-02.json'
import { sampleSchema, type DetectionTargetData, type GroundTruth, type Sample } from '../content/schema'
import { buildPracticeFeedback, questionsForSample } from './practice'

const GT_BOX: [number, number, number, number] = [100, 100, 300, 300]

function detection(
  overrides: Partial<DetectionTargetData> = {},
): DetectionTargetData {
  return {
    id: 'd1',
    class_name: 'bicycle',
    label_zh: '自行车',
    confidence: 0.9,
    box: GT_BOX,
    ground_point: [200, 300],
    overlap_ratio: 1,
    status: 'suspected',
    reason: '底边中心点位于盲道区域内',
    ...overrides,
  }
}

function groundTruth(overrides: Partial<GroundTruth> = {}): GroundTruth {
  return {
    id: 'g1',
    class_name: 'bicycle',
    label_zh: '自行车',
    box: GT_BOX,
    occupies: 'yes',
    note: '车轮压在盲道上',
    ...overrides,
  }
}

function sample(
  detections: DetectionTargetData[],
  groundTruths: GroundTruth[] = [groundTruth()],
  feedback?: Sample['feedback'],
): Sample {
  return sampleSchema.parse({
    id: 'sample-01',
    title: '测试示例',
    description: '只用于单元测试',
    image: 'sample-01.jpg',
    width: 800,
    height: 600,
    featured: false,
    errorCase: null,
    placeholder: true,
    polygons: [
      [
        [100, 200],
        [300, 200],
        [300, 500],
        [100, 500],
      ],
    ],
    detections,
    groundTruth: groundTruths,
    feedback,
  })
}

const sample01 = sampleSchema.parse(sample01Json)
const sample02 = sampleSchema.parse(sample02Json)

describe('练习出题顺序与数量', () => {
  it('示例 A：自行车两题、行人两题，最后补锥桶漏检题', () => {
    const questions = questionsForSample(sample01)
    expect(questions).toHaveLength(5)
    expect(questions.map((question) => question.kind)).toEqual([
      'box',
      'occupancy',
      'box',
      'occupancy',
      'occupancy',
    ])
    expect(questions.map((question) => question.detectionId)).toEqual([
      'd1',
      'd1',
      'd2',
      'd2',
      null,
    ])
    expect(questions[0].standardAnswer).toBe('right')
    expect(questions[1].standardAnswer).toBe('yes')
    expect(questions[1].aiAnswer).toBe('yes')
    expect(questions[4].isMissed).toBe(true)
    expect(questions[4].targetLabel).toBe('锥桶')
    expect(questions[4].standardAnswer).toBe('yes')
    expect(questions[4].cards).toEqual(
      expect.arrayContaining(['missed', 'unknown-class']),
    )
  })

  it('示例 B：按框从左到右出题；误检框只出框题，偏移目标不重复补漏检', () => {
    const questions = questionsForSample(sample02)
    expect(questions).toHaveLength(5)
    expect(questions.map((question) => question.detectionId)).toEqual([
      'd2',
      'd2',
      'd1',
      'd1',
      'd3',
    ])
    expect(questions.map((question) => question.kind)).toEqual([
      'box',
      'occupancy',
      'box',
      'occupancy',
      'box',
    ])
    expect(questions[4].standardAnswer).toBe('false_positive')
    expect(questions.filter((question) => question.isMissed)).toHaveLength(0)
  })

  it('阈值只筛 AI 框：0.4 时误检框不再出题', () => {
    const questions = questionsForSample(sample02, 0.4)
    expect(questions.map((question) => question.detectionId)).toEqual([
      'd2',
      'd2',
      'd1',
      'd1',
    ])
  })

  it('类别认错的框仍出占用题，误检框不出第二题', () => {
    const wrongClass = sample(
      [detection({ class_name: 'dog', label_zh: '狗' })],
      [groundTruth()],
    )
    const wrongClassQuestions = questionsForSample(wrongClass)
    expect(wrongClassQuestions).toHaveLength(2)
    expect(wrongClassQuestions[0].standardAnswer).toBe('wrong_class')
    expect(wrongClassQuestions[1].kind).toBe('occupancy')

    const falsePositive = sample(
      [detection({ id: 'd-fp', box: [500, 100, 700, 300] })],
      [groundTruth()],
    )
    const falsePositiveQuestions = questionsForSample(falsePositive)
    // 误检框本身只出框题；没被任何框匹配的标准目标仍要补一道漏检占用题。
    expect(falsePositiveQuestions).toHaveLength(2)
    expect(falsePositiveQuestions[0].standardAnswer).toBe('false_positive')
    expect(falsePositiveQuestions[0].kind).toBe('box')
    expect(falsePositiveQuestions[1].isMissed).toBe(true)
  })
})

describe('四种反馈分支', () => {
  it('学生对、AI 也对：鼓励 + 原理，不弹卡片', () => {
    const question = questionsForSample(sample([detection()]))[0]
    const feedback = buildPracticeFeedback(
      question,
      'right',
      sample([detection()]),
    )
    expect(feedback.branch).toBe('studentRightAiRight')
    expect(feedback.title).toBe('判断正确！')
    expect(feedback.body).toContain('IoU')
    expect(feedback.tone).toBe('success')
    expect(feedback.autoOpenCard).toBe(false)
    expect(feedback.showCardButton).toBe(false)
  })

  it('学生错、AI 对：通俗解释 + 查看卡片按钮', () => {
    const model = sample([detection()])
    const question = questionsForSample(model)[0]
    const feedback = buildPracticeFeedback(question, 'offset', model)
    expect(feedback.branch).toBe('studentWrongAiRight')
    expect(feedback.title).toBe('这次没判断对，看看原因')
    expect(feedback.tone).toBe('error')
    expect(feedback.showCardButton).toBe(true)
    expect(feedback.autoOpenCard).toBe(false)
    expect(feedback.cards).toEqual(expect.arrayContaining(['iou']))
    expect(feedback.body).toContain('IoU')
  })

  it('学生对、AI 错：显示“你比 AI 更准”，自动弹卡片', () => {
    const model = sample([detection({ box: [200, 100, 400, 300] })])
    const question = questionsForSample(model)[0]
    const feedback = buildPracticeFeedback(question, 'offset', model)
    expect(feedback.branch).toBe('studentRightAiWrong')
    expect(feedback.title).toBe('这次你比 AI 判断得更准！')
    expect(feedback.tone).toBe('success')
    expect(feedback.autoOpenCard).toBe(true)
    expect(feedback.cards[0]).toBe('iou')
  })

  it('学生错、AI 也错：解释 + 卡片，并说明 AI 也判断错了', () => {
    const model = sample([detection({ box: [200, 100, 400, 300] })])
    const question = questionsForSample(model)[0]
    const feedback = buildPracticeFeedback(question, 'right', model)
    expect(feedback.branch).toBe('studentWrongAiWrong')
    expect(feedback.title).toBe('你和 AI 都判断错了')
    expect(feedback.note).toBe('AI 在这里也判断错了。')
    expect(feedback.autoOpenCard).toBe(true)
    expect(feedback.body).toContain('IoU')
  })

  it('占用题：学生答对而 AI 判错时，自动打开接地点/盲道区域卡片', () => {
    const model = sample([detection({ status: 'clear' })], [groundTruth()])
    const question = questionsForSample(model)[1]
    const feedback = buildPracticeFeedback(question, 'yes', model)
    expect(question.kind).toBe('occupancy')
    expect(question.aiAnswer).toBe('no')
    expect(feedback.branch).toBe('studentRightAiWrong')
    expect(feedback.autoOpenCard).toBe(true)
    expect(feedback.cards).toEqual(
      expect.arrayContaining(['ground-point', 'polygon']),
    )
  })

  it('遮挡型 unsure 使用案例备注，不编造“压到边缘、接地点在外”', () => {
    const occluded = sampleSchema.parse({
      ...sample01Json,
      groundTruth: sample01Json.groundTruth.map((item) =>
        item.id === 'g1'
          ? {
              ...item,
              occupies: 'unsure',
              note: '接地点被遮挡，无法确认是否在盲道内，需要人工复核。',
            }
          : item,
      ),
    })
    const question = questionsForSample(occluded)[1]
    const feedback = buildPracticeFeedback(question, 'unsure', occluded)
    expect(question.kind).toBe('occupancy')
    expect(question.standardAnswer).toBe('unsure')
    expect(feedback.studentCorrect).toBe(true)
    expect(feedback.body).toContain('接地点被遮挡，无法确认是否在盲道内')
    expect(feedback.body).not.toContain('压到盲道边缘')
    expect(feedback.body).not.toContain('接地点在外')
  })

  it('同一个目标既有偏移又占用判错时，占用题先弹占用卡片', () => {
    const model = sample(
      [detection({ box: [200, 100, 400, 300], status: 'clear' })],
      [groundTruth()],
    )
    const question = questionsForSample(model)[1]
    const feedback = buildPracticeFeedback(question, 'yes', model)
    expect(question.kind).toBe('occupancy')
    expect(feedback.cards[0]).toBe('ground-point')
    expect(feedback.cards).toContain('iou')
  })

  it('漏检题：说明 AI 漏检，并自动打开 missed 或 unknown-class 卡片', () => {
    const cone = groundTruth({
      id: 'g2',
      class_name: 'traffic_cone',
      label_zh: '锥桶',
      occupies: 'yes',
    })
    const model = sample([], [cone])
    const question = questionsForSample(model)[0]
    const feedback = buildPracticeFeedback(question, 'yes', model)
    expect(question.isMissed).toBe(true)
    expect(feedback.branch).toBe('studentRightAiWrong')
    expect(feedback.note).toBe('AI 漏检了它。')
    expect(feedback.autoOpenCard).toBe(true)
    expect(feedback.cards[0]).toBe('unknown-class')
  })
})

describe('示例自定义反馈与兜底', () => {
  it('示例 JSON 的 feedback 优先于公共模板', () => {
    const model = sample([detection()], [groundTruth()], {
      g1: {
        box: { right: '这张图的自行车框很准。', wrong: '再对照标准框看看。' },
        occupancy: { right: '车轮确实压在盲道上。', wrong: '再看接地点。' },
      },
    })
    const question = questionsForSample(model)[0]
    const feedback = buildPracticeFeedback(question, 'right', model)
    expect(feedback.body).toBe('这张图的自行车框很准。')
  })

  it('示例 feedback 为空字符串时回退到模板', () => {
    const model = sample([detection()], [groundTruth()], {
      g1: {
        box: { right: '   ', wrong: '' },
        occupancy: { right: '', wrong: '' },
      },
    })
    const question = questionsForSample(model)[0]
    const feedback = buildPracticeFeedback(question, 'right', model)
    expect(feedback.body).toContain('IoU')
  })
})
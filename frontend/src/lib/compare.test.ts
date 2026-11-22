// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-22，R4A
import { describe, expect, it } from 'vitest'

import { sampleSchema, type DetectionTargetData, type GroundTruth } from '../content/schema'
import { compareSample } from './compare'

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
  overrides: Record<string, string[]> = {},
) {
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
    cardOverrides: Object.keys(overrides).length > 0 ? overrides : undefined,
  })
}

describe('AI 框判定', () => {
  it('IoU ≥ 0.5 且类别相同：画得对', () => {
    const result = compareSample(sample([detection()]), [detection()], 0.25)
    const compared = result.detections[0]
    expect(compared.judgement).toBe('right')
    expect(compared.matchedGtId).toBe('g1')
    expect(compared.issues).toEqual([])
    expect(compared.cards).toEqual([])
    expect(result.groundTruth[0].detected).toBe(true)
    expect(result.issueBadgeCount).toBe(0)
  })

  it('IoU ≥ 0.5 但类别不同：类别认错了', () => {
    const result = compareSample(
      sample([detection({ class_name: 'dog', label_zh: '狗' })]),
      [detection({ class_name: 'dog', label_zh: '狗' })],
      0.25,
    )
    const compared = result.detections[0]
    expect(compared.judgement).toBe('wrong_class')
    expect(compared.matchedGtId).toBe('g1')
    expect(compared.issues).toEqual(['wrong_class'])
    expect(compared.cards).toEqual(['class'])
    expect(compared.occupancy?.matches).toBe(true)
  })

  it('0.1 ≤ IoU < 0.5：位置偏了，且仍记 matchedGt', () => {
    const result = compareSample(
      sample([detection({ box: [200, 100, 400, 300] })]),
      [detection({ box: [200, 100, 400, 300] })],
      0.25,
    )
    const compared = result.detections[0]
    expect(compared.judgement).toBe('offset')
    expect(compared.iou).toBeCloseTo(1 / 3, 5)
    expect(compared.matchedGtId).toBe('g1')
    expect(compared.issues).toEqual(['offset'])
    expect(compared.cards).toEqual(['iou'])
    expect(compared.occupancy?.expected).toBe('yes')
  })

  it('IoU < 0.1：误检', () => {
    const emptyDetection = detection({
      id: 'd-fp',
      class_name: 'dog',
      label_zh: '狗',
      box: [500, 100, 700, 300],
      status: 'clear',
    })
    const result = compareSample(
      sample([emptyDetection]),
      [emptyDetection],
      0.25,
    )
    const compared = result.detections[0]
    expect(compared.judgement).toBe('false_positive')
    expect(compared.matchedGt).toBeNull()
    expect(compared.occupancy).toBeNull()
    expect(compared.issues).toEqual(['false_positive'])
    expect(compared.cards).toEqual(['false-positive'])
  })
})

describe('标准答案判定', () => {
  it('没有任何 AI 框时记为漏检', () => {
    const result = compareSample(sample([]), [], 0.25)
    const gt = result.groundTruth[0]
    expect(gt.missed).toBe(true)
    expect(gt.unknownClass).toBe(false)
    expect(gt.issues).toEqual(['missed'])
    expect(gt.cards).toEqual(['missed'])
    expect(result.issueBadgeCount).toBe(1)
  })

  it('不在 COCO 白名单中的类别额外标记 unknown_class', () => {
    const cone = groundTruth({
      id: 'g2',
      class_name: 'traffic_cone',
      label_zh: '锥桶',
      box: [500, 300, 600, 420],
    })
    const result = compareSample(
      sample([], [groundTruth(), cone], { g2: ['unknown-class'] }),
      [],
      0.25,
    )
    const compared = result.groundTruth.find(
      (item) => item.groundTruth.id === 'g2',
    )
    expect(result.groundTruth[0].detected).toBe(false)
    expect(compared?.missed).toBe(true)
    expect(compared?.unknownClass).toBe(true)
    expect(compared?.cards).toEqual(['unknown-class'])
  })

  it('只有位置偏了的框时，标准答案记为未达 0.5，但不在画布上重复显示漏检', () => {
    const shifted = detection({ box: [200, 100, 400, 300] })
    const result = compareSample(sample([shifted]), [shifted], 0.25)
    const gt = result.groundTruth[0]
    expect(gt.detected).toBe(false)
    expect(gt.missed).toBe(true)
    expect(gt.hasOverlapCandidate).toBe(true)
    expect(gt.issues).toEqual([])
    expect(result.detections[0].issues).toEqual(['offset'])
    expect(result.issueBadgeCount).toBe(1)
  })
})

describe('占用判断比对', () => {
  it.each([
    ['suspected', 'yes', true],
    ['review', 'unsure', true],
    ['clear', 'no', true],
    ['review', 'yes', false],
    ['clear', 'unsure', false],
  ] as const)(
    'AI %s 对应标准答案 %s：%s',
    (status, occupies, matches) => {
      const current = detection({ status })
      const result = compareSample(
        sample([current], [groundTruth({ occupies })]),
        [current],
        0.25,
      )
      expect(result.detections[0].occupancy?.matches).toBe(matches)
      if (!matches) {
        expect(result.detections[0].issues).toContain('occupancy')
        expect(result.detections[0].cards).toEqual(
          expect.arrayContaining(['ground-point', 'polygon']),
        )
      }
    },
  )

  it('未判定时没有人工可比较的占用结论', () => {
    const current = detection({ status: 'undetermined' })
    const result = compareSample(sample([current]), [current], 0.25)
    expect(result.detections[0].occupancy).toBeNull()
    expect(result.detections[0].issues).toEqual([])
  })

  it('cardOverrides 优先于自动映射', () => {
    const current = detection({ status: 'clear' })
    const result = compareSample(
      sample([current], [groundTruth()], { g1: ['custom-card'] }),
      [current],
      0.25,
    )
    expect(result.detections[0].cards).toEqual(['custom-card'])
  })
})

describe('阈值和一对一匹配', () => {
  it('阈值只筛 AI 框，调高后错误和占用判断一起消失', () => {
    const low = detection({ id: 'd-low', confidence: 0.2 })
    const model = sample([low])

    const belowThreshold = compareSample(model, [low], 0.25)
    expect(belowThreshold.detections).toEqual([])
    expect(belowThreshold.groundTruth[0].missed).toBe(true)
    expect(belowThreshold.issueBadgeCount).toBe(1)

    const visible = compareSample(model, [low], 0.1)
    expect(visible.detections).toHaveLength(1)
    expect(visible.detections[0].judgement).toBe('right')
    expect(visible.issueBadgeCount).toBe(0)
  })

  it('两个 AI 框只匹配同一个标准框一次，另一个按误检处理', () => {
    const high = detection({ id: 'd-high', confidence: 0.9 })
    const duplicate = detection({ id: 'd-low', confidence: 0.8 })
    const result = compareSample(sample([high, duplicate]), [high, duplicate], 0.25)
    expect(result.detections).toHaveLength(2)
    expect(result.detections[0].judgement).toBe('right')
    expect(result.detections[1].judgement).toBe('false_positive')
    expect(result.groundTruth[0].bestDetectionId).toBe('d-high')
    expect(result.groundTruth[0].detected).toBe(true)
  })
})
// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-22，R4A；修改：R4A-fix1 2026-11-22
import { describe, expect, it } from 'vitest'

import indexJson from '../../public/samples/index.json'
import sample01Json from '../../public/samples/sample-01.json'
import sample02Json from '../../public/samples/sample-02.json'
import { sampleIndexSchema, sampleSchema } from '../content/schema'
import { compareSample } from './compare'

const index = sampleIndexSchema.parse(indexJson)
const sample01 = sampleSchema.parse(sample01Json)
const sample02 = sampleSchema.parse(sample02Json)

describe('随仓库提交的占位示例', () => {
  it('index.json 与两份示例的基本信息一致', () => {
    expect(index).toHaveLength(2)
    for (const [position, sample] of [sample01, sample02].entries()) {
      const entry = index[position]
      expect(entry.id).toBe(sample.id)
      expect(entry.title).toBe(sample.title)
      expect(entry.thumbnail).toBe(sample.image)
      expect(entry.featured).toBe(sample.featured)
      expect(entry.placeholder).toBe(true)
    }
  })

  it('示例 A：自行车判断正确，锥桶漏检且属于模型不认识的类别', () => {
    const result = compareSample(sample01, sample01.detections, 0.25)
    expect(result.detections.map((item) => item.judgement)).toEqual(['right', 'right'])
    const cone = result.groundTruth.find((item) => item.groundTruth.id === 'g2')
    expect(cone?.missed).toBe(true)
    expect(cone?.unknownClass).toBe(true)
    expect(cone?.siteFiltered).toBe(false)
    expect(cone?.cards).toEqual(expect.arrayContaining(['missed', 'unknown-class']))
    expect(result.issueBadgeCount).toBe(1)
  })

  it('示例 B：默认阈值下有偏移和误检两枚徽标，调高到 0.4 后误检消失', () => {
    const result = compareSample(sample02, sample02.detections, 0.25)
    const bicycle = result.detections.find((item) => item.detection.id === 'd2')
    const falsePositive = result.detections.find((item) => item.detection.id === 'd3')
    expect(bicycle?.judgement).toBe('offset')
    expect(falsePositive?.judgement).toBe('false_positive')
    expect(result.issueBadgeCount).toBe(2)

    const filtered = compareSample(sample02, sample02.detections, 0.4)
    expect(filtered.detections.map((item) => item.detection.id)).toEqual(['d1', 'd2'])
    expect(filtered.issueBadgeCount).toBe(1)
  })
})
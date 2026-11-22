// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-22，R4A-fix1；修改：R4A-fix2 2026-11-22
import { describe, expect, it } from 'vitest'

import { sampleSchema } from './schema'
import { formatZodError } from './validationMessages'

function validSample(): Record<string, unknown> {
  return {
    id: 'sample-99',
    title: '校验负例',
    description: '只在内存里检查错误文案',
    image: 'sample-99.jpg',
    width: 1600,
    height: 1200,
    featured: false,
    errorCase: null,
    placeholder: true,
    polygons: [
      [
        [0, 0],
        [100, 0],
        [100, 100],
      ],
    ],
    detections: [],
    groundTruth: [
      {
        id: 'g1',
        class_name: 'bicycle',
        label_zh: '自行车',
        box: [0, 0, 100, 100],
        occupies: 'yes',
        note: '测试',
      },
    ],
  }
}

function errorsFor(overrides: Record<string, unknown>): string[] {
  const parsed = sampleSchema.safeParse({ ...validSample(), ...overrides })
  expect(parsed.success).toBe(false)
  if (parsed.success) {
    return []
  }
  return formatZodError('sample-99.json', parsed.error)
}

describe('内容校验中文错误', () => {
  it('width 是字符串时指出文件、字段和正确类型', () => {
    const messages = errorsFor({ width: '1600' })
    expect(messages).toContain('sample-99.json 的 width 必须是数字')
    expect(messages.join('')).not.toMatch(/Invalid input|received string/)
  })

  it('title 为空字符串时说明不能为空', () => {
    const messages = errorsFor({ title: '' })
    expect(messages).toContain('sample-99.json 的 title 不能为空')
    expect(messages.join('')).not.toMatch(/Too small|expected string/)
  })

  it('缺少必填字段时明确说缺少', () => {
    const sample = validSample()
    delete sample.description
    delete sample.polygons
    const parsed = sampleSchema.safeParse(sample)
    expect(parsed.success).toBe(false)
    if (!parsed.success) {
      const messages = formatZodError('sample-99.json', parsed.error)
      expect(messages).toContain('sample-99.json 的 description 缺少必填字段')
      expect(messages).toContain('sample-99.json 的 polygons 缺少必填字段')
    }
  })

  it('数值范围错误用中文说明上下限', () => {
    const messages = errorsFor({ width: 0, height: -10 })
    expect(messages).toContain('sample-99.json 的 width 必须大于 0')
    expect(messages).toContain('sample-99.json 的 height 必须大于 0')
    expect(messages.join('')).not.toMatch(/Too small|expected number/)
  })

  it('布尔类型错误用中文说明', () => {
    const messages = errorsFor({ featured: 'yes' })
    expect(messages).toContain('sample-99.json 的 featured 必须是 true 或 false')
    expect(messages.join('')).not.toMatch(/Invalid input|expected boolean/)
  })

  it('检测框填文字时说明需要四个数字，不出现 tuple', () => {
    const base = validSample()
    const groundTruth = base.groundTruth as Array<Record<string, unknown>>
    const messages = errorsFor({
      groundTruth: [{ ...groundTruth[0], box: '不是坐标框' }],
    })
    const text = messages.join('\n')
    expect(text).toContain('sample-99.json 的 groundTruth[0].box')
    expect(text).toContain('4 个数字')
    expect(text).not.toContain('tuple')
  })

  it('接地点填对象时说明需要两个数字，不出现 tuple', () => {
    const detection = {
      id: 'd1',
      class_name: 'bicycle',
      label_zh: '自行车',
      confidence: 0.9,
      box: [0, 0, 10, 10],
      ground_point: { x: 1, y: 2 },
      overlap_ratio: 0,
      status: 'clear',
      reason: '测试',
    }
    const messages = errorsFor({ detections: [detection] })
    const text = messages.join('\n')
    expect(text).toContain('sample-99.json 的 detections[0].ground_point')
    expect(text).toContain('2 个数字')
    expect(text).not.toContain('tuple')
  })
})
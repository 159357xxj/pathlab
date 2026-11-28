// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-22，R3B；修改：R7 2026-11-28
import { describe, expect, it } from 'vitest'

import { detectErrorForStatus } from './detectApi'

describe('检测失败的分类提示', () => {
  it.each([
    [413, 'too-large', '10MB'],
    [400, 'bad-request', 'JPG 或 PNG'],
    [422, 'bad-polygons', '盲道'],
    [503, 'unavailable', '模型'],
  ] as const)('%i 给出独立的中文提示', (status, kind, keyword) => {
    const error = detectErrorForStatus(status)
    expect(error.kind).toBe(kind)
    expect(error.title).toContain(String(status))
    expect(error.message).toContain(keyword)
  })

  it('模型缺失的提示写清 yolo11n.pt 该放到哪里', () => {
    const error = detectErrorForStatus(503)
    expect(error.title).toContain('模型未加载')
    expect(error.message).toContain('backend/models/')
  })

  it('后端给出更具体的中文说明时优先显示它', () => {
    const error = detectErrorForStatus(400, '图片无法读取，请上传有效的 JPEG 或 PNG 图片')
    expect(error.message).toBe('图片无法读取，请上传有效的 JPEG 或 PNG 图片')
    expect(detectErrorForStatus(400, '   ').message).toContain('后端没有接受这个文件')
  })

  it('未知状态按通用失败处理', () => {
    const error = detectErrorForStatus(500)
    expect(error.kind).toBe('server')
    expect(error.message).toContain('稍后重试')
  })
})
// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-23，R4B-fix1
import { describe, expect, it } from 'vitest'

import {
  AI_JUDGEMENT_BADGES,
  groundTruthBadgeMeta,
} from './authorPreviewStatus'

describe('作者预览状态徽章', () => {
  it('四个 AI 判定分支都有中文和图标', () => {
    const meta = Object.values(AI_JUDGEMENT_BADGES)
    expect(meta).toHaveLength(4)
    expect(meta.map((item) => item.label)).toEqual([
      '画得对',
      '类别错',
      '位置偏了',
      '误检',
    ])
    expect(meta.every((item) => item.icon.length > 0)).toBe(true)
  })

  it('标准答案的已检出、偏移、漏检都有中文和图标', () => {
    expect(groundTruthBadgeMeta(false, false)).toEqual({
      label: '已检出',
      tone: 'ok',
      icon: 'check',
    })
    expect(groundTruthBadgeMeta(false, true)).toEqual({
      label: '位置偏了',
      tone: 'warn',
      icon: 'alert',
    })
    expect(groundTruthBadgeMeta(true, false)).toEqual({
      label: '漏检',
      tone: 'error',
      icon: 'x',
    })
  })
})
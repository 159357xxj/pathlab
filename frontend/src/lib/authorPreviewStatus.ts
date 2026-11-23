// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-23，R4B-fix1
import type { AiJudgement } from './compare'

export type PreviewBadgeTone = 'ok' | 'error' | 'warn'
export type PreviewBadgeIcon = 'check' | 'x' | 'alert'

export interface PreviewBadgeMeta {
  label: string
  tone: PreviewBadgeTone
  icon: PreviewBadgeIcon
}

export const AI_JUDGEMENT_BADGES: Record<AiJudgement, PreviewBadgeMeta> = {
  right: { label: '画得对', tone: 'ok', icon: 'check' },
  wrong_class: { label: '类别错', tone: 'error', icon: 'x' },
  offset: { label: '位置偏了', tone: 'warn', icon: 'alert' },
  false_positive: { label: '误检', tone: 'error', icon: 'x' },
}

export function groundTruthBadgeMeta(
  missed: boolean,
  offset: boolean,
): PreviewBadgeMeta {
  if (missed) {
    return { label: '漏检', tone: 'error', icon: 'x' }
  }
  if (offset) {
    return { label: '位置偏了', tone: 'warn', icon: 'alert' }
  }
  return { label: '已检出', tone: 'ok', icon: 'check' }
}

export const OCCUPANCY_MISMATCH_ICON: PreviewBadgeIcon = 'alert'
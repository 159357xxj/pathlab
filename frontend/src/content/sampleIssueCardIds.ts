// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-24，R5A
/** 预设示例的每种错误使用哪些知识点卡片；内容校验和比对逻辑共读这一份。 */
import type { SampleIssueKind } from './sampleIssues.ts'

export const ISSUE_CARD_IDS: Record<SampleIssueKind, readonly string[]> = {
  false_positive: ['false-positive'],
  missed: ['missed'],
  unknown_class: ['unknown-class'],
  not_displayed: ['class'],
  offset: ['iou'],
  wrong_class: ['class'],
  occupancy: ['ground-point', 'polygon'],
}
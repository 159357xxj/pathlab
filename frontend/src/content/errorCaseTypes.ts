// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-26，R6B
/**
 * 示例 JSON 里的 errorCase 键 → 知识点卡片 id。
 * 这里只放映射；错误类型的名称和一句话说明是教学文字，放在 lessons.json 的 errors.errorTypes。
 */
import type { ErrorCase } from './schema'

export const ERROR_CASE_CARD_IDS: Record<ErrorCase, string> = {
  missed: 'missed',
  false_positive: 'false-positive',
  occlusion: 'occlusion',
  bad_polygon: 'polygon',
  unknown_class: 'unknown-class',
}
// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-26，R6A-fix1
import type { Sample } from '../content/schema'
import type { CaseSource } from '../store/caseStore'

export type DetectionSourceKind = 'placeholder' | 'uploaded' | 'stored'

/**
 * 教学页所有检测框/置信度图共用的来源判断。
 * 占位示例的数据由脚本预设；上传图片来自最近一次模型推理；
 * 非占位预设示例则视为已审核的模型预存结果。
 */
export function detectionSourceKind(
  source: CaseSource | null,
  sample: Pick<Sample, 'placeholder'> | null,
): DetectionSourceKind {
  if (source === 'upload') {
    return 'uploaded'
  }
  if (source === 'sample' && sample && !sample.placeholder) {
    return 'stored'
  }
  return 'placeholder'
}
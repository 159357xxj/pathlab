// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-22，R4A-fix1
/** 比对结果里的错误类型键；界面文案放在 content/sampleErrorMessages.json。 */
export const SAMPLE_ISSUE_KINDS = [
  'false_positive',
  'missed',
  'unknown_class',
  'not_displayed',
  'offset',
  'wrong_class',
  'occupancy',
] as const

export type SampleIssueKind = (typeof SAMPLE_ISSUE_KINDS)[number]
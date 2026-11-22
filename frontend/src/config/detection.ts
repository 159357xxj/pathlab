// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2-fix1；修改：R3A 2026-11-21；修改：R3B 2026-11-22；修改：R4A 2026-11-22
/**
 * 与 backend/app/config.py 的 CLASS_WHITELIST 保持一致。
 * 标准答案里出现这些名字以外的类别，表示“模型不认识的物体”。
 */
export const TARGET_CLASS_NAMES = [
  'person',
  'bicycle',
  'motorcycle',
  'car',
  'bus',
  'truck',
  'bench',
  'chair',
  'potted plant',
  'fire hydrant',
  'suitcase',
  'dog',
] as const

export const TARGET_CLASS_WHITELIST: ReadonlySet<string> = new Set(
  TARGET_CLASS_NAMES,
)

export const CONF_FLOOR = 0.05
export const DEFAULT_DISPLAY_THRESHOLD = 0.25
export const MAX_DISPLAY_THRESHOLD = 0.95
export const DETECTION_TIMEOUT_MS = 20_000

/** 与后端 config.py 保持一致。 */
export const REVIEW_OVERLAP_RATIO = 0.2
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024
export const ACCEPTED_IMAGE_TYPES = 'image/jpeg,image/png,.jpg,.jpeg,.png'

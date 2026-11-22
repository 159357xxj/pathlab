// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2-fix1；修改：R3A 2026-11-21；修改：R3B 2026-11-22；修改：R4A 2026-11-22；修改：R4A-fix1 2026-11-22
/** YOLO11n 使用的 COCO 80 类名称，顺序与模型 `names` 一致。 */
export const COCO_CLASS_NAMES = [
  'person',
  'bicycle',
  'car',
  'motorcycle',
  'airplane',
  'bus',
  'train',
  'truck',
  'boat',
  'traffic light',
  'fire hydrant',
  'stop sign',
  'parking meter',
  'bench',
  'bird',
  'cat',
  'dog',
  'horse',
  'sheep',
  'cow',
  'elephant',
  'bear',
  'zebra',
  'giraffe',
  'backpack',
  'umbrella',
  'handbag',
  'tie',
  'suitcase',
  'frisbee',
  'skis',
  'snowboard',
  'sports ball',
  'kite',
  'baseball bat',
  'baseball glove',
  'skateboard',
  'surfboard',
  'tennis racket',
  'bottle',
  'wine glass',
  'cup',
  'fork',
  'knife',
  'spoon',
  'bowl',
  'banana',
  'apple',
  'sandwich',
  'orange',
  'broccoli',
  'carrot',
  'hot dog',
  'pizza',
  'donut',
  'cake',
  'chair',
  'couch',
  'potted plant',
  'bed',
  'dining table',
  'toilet',
  'tv',
  'laptop',
  'mouse',
  'remote',
  'keyboard',
  'cell phone',
  'microwave',
  'oven',
  'toaster',
  'sink',
  'refrigerator',
  'book',
  'clock',
  'vase',
  'scissors',
  'teddy bear',
  'hair drier',
  'toothbrush',
] as const

export const COCO_CLASS_WHITELIST: ReadonlySet<string> = new Set(
  COCO_CLASS_NAMES,
)

/**
 * 网站只展示与盲道占用相关的 12 类；这是“网站展示白名单”，
 * 不是模型能力边界。模型认识但这里没有的类别（如 cat、handbag）
 * 应解释为“网站未展示”，不能说成 COCO 不认识。
 */
export const DISPLAY_CLASS_NAMES = [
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

export const DISPLAY_CLASS_WHITELIST: ReadonlySet<string> = new Set(
  DISPLAY_CLASS_NAMES,
)

export const CONF_FLOOR = 0.05
export const DEFAULT_DISPLAY_THRESHOLD = 0.25
export const MAX_DISPLAY_THRESHOLD = 0.95
export const DETECTION_TIMEOUT_MS = 20_000

/** 框画得对的 IoU 标准；≥ 0.5 才算这个标准答案被检出。 */
export const IOU_MATCH_THRESHOLD = 0.5
/** 位置偏了的 IoU 下限；低于 0.1 视为没有找到同一个目标。 */
export const IOU_OFFSET_FLOOR = 0.1

/** 与后端 config.py 保持一致。 */
export const REVIEW_OVERLAP_RATIO = 0.2
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024
export const ACCEPTED_IMAGE_TYPES = 'image/jpeg,image/png,.jpg,.jpeg,.png'

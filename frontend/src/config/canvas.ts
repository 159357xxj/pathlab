// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R3A；修改：R3B 2026-11-22；修改：R4B 2026-11-23；修改：R6B 2026-11-26
/**
 * Konva 需要真实的颜色字符串，不能直接读 Tailwind 类名。
 * 这里的值逐项对应 index.css 中的 CSS 变量（UI 设计规范第 1 节）。
 */
export const CANVAS_COLORS = {
  brand: '#F2B705',
  brandInk: '#8A6100',
  surface: '#FFFFFF',
  text: '#1F2328',
  surface2: '#F3F0E8',
  info: '#2F6FDB',
  polygonFill: 'rgba(242, 183, 5, 0.28)',
  polygonFillSelected: 'rgba(242, 183, 5, 0.38)',
  // 近透明的命中填充，让检测框内部也能点击；视觉上看不出这一层。
  boxHitFill: 'rgba(255, 255, 255, 0.001)',
  boxDraftFill: 'rgba(242, 183, 5, 0.12)',
  suspected: '#D64545',
  review: '#7C5CD6',
  clear: '#2E9D6A',
  undetermined: '#8A8F98',
} as const

/** IoU 量尺画板专用配色：黄框 A、蓝框 B、紫色交集、灰色并集轮廓。 */
export const IOU_BOARD_COLORS = {
  boxA: '#F2B705',
  boxB: '#2F6FDB',
  intersectionFill: 'rgba(124, 92, 214, 0.28)',
  intersectionStroke: '#7C5CD6',
  union: '#5B616E',
  halo: '#FFFFFF',
  handle: '#FFFFFF',
} as const

export const STATUS_CANVAS_COLORS = {
  suspected: CANVAS_COLORS.suspected,
  review: CANVAS_COLORS.review,
  clear: CANVAS_COLORS.clear,
  undetermined: CANVAS_COLORS.undetermined,
} as const

export const CANVAS_PADDING = 16

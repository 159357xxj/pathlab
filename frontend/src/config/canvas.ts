// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R3A；修改：R3B 2026-11-22；修改：R4B 2026-11-23；修改：R6B 2026-11-26；修改：R6B-fix1 2026-11-28
/**
 * Konva 需要真实的颜色字符串，不能直接读 Tailwind 类名。
 * 这里的值逐项对应 index.css 中的 CSS 变量（UI 设计规范第 1 节）。
 */
export const CANVAS_COLORS = {
  brand: '#F2B705',
  brandInk: '#8A6100',
  surface: '#FFFFFF',
  text: '#1F2328',
  // --text-2 次要文字，也用作并集轮廓的灰色。
  text2: '#5B616E',
  surface2: '#F3F0E8',
  // --bg 页面暖白背景，教学画板的底色。
  pageBackground: '#FAF8F3',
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

/**
 * IoU 量尺画板配色：主画板和挑战二的估计题画板共用这一份。
 * 除透明填充外都由 CANVAS_COLORS 派生，避免组件里再写色值。
 */
export const IOU_BOARD_COLORS = {
  boardBackground: CANVAS_COLORS.pageBackground,
  boxA: CANVAS_COLORS.brand,
  boxALabel: CANVAS_COLORS.brandInk,
  boxB: CANVAS_COLORS.info,
  boxBFill: 'rgba(47, 111, 219, 0.08)',
  intersectionFill: 'rgba(124, 92, 214, 0.28)',
  intersectionStroke: CANVAS_COLORS.review,
  union: CANVAS_COLORS.text2,
  unionFill: 'rgba(91, 97, 110, 0.14)',
  halo: CANVAS_COLORS.surface,
  handle: CANVAS_COLORS.surface,
} as const

export const STATUS_CANVAS_COLORS = {
  suspected: CANVAS_COLORS.suspected,
  review: CANVAS_COLORS.review,
  clear: CANVAS_COLORS.clear,
  undetermined: CANVAS_COLORS.undetermined,
} as const

export const CANVAS_PADDING = 16

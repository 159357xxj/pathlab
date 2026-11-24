// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-24，R5A；修改：R5A-fix1 2026-11-24；修改：R5A-fix3 2026-11-24
/**
 * 知识点卡片的纯几何定位：优先放在目标旁空间最大的一侧，保证卡片不压住
 * 目标框，并尽量避开其他检测框、标准答案框和红色 ✕。
 */
export interface ScreenRect {
  left: number
  top: number
  right: number
  bottom: number
}

export interface CardSize {
  width: number
  height: number
}

export type CardSide = 'right' | 'left' | 'bottom' | 'top' | 'auto'

export interface KnowledgeCardPlacement {
  left: number
  top: number
  width: number
  height: number
  side: CardSide
  /**
   * 目标太大、画布内找不到既不压目标又不越界的空位时为 true。
   * 界面会把卡片停靠到画布外的左下角，而不是让它被 overflow 裁掉。
   */
  fallback: boolean
}

interface PlacementInput {
  target: ScreenRect
  canvas: { width: number; height: number }
  size: CardSize
  /** 其他目标框、标准答案框和徽标等需要尽量避开的矩形。 */
  obstacles?: readonly ScreenRect[]
  /** 标准目标框和其他卡片组；这些不允许正常内嵌卡片覆盖，重叠时必须走后备。 */
  hardObstacles?: readonly ScreenRect[]
  padding?: number
  gap?: number
}

const DEFAULT_PADDING = 8
const DEFAULT_GAP = 12

function overlapArea(first: ScreenRect, second: ScreenRect): number {
  const width = Math.max(
    0,
    Math.min(first.right, second.right) - Math.max(first.left, second.left),
  )
  const height = Math.max(
    0,
    Math.min(first.bottom, second.bottom) - Math.max(first.top, second.top),
  )
  return width * height
}

function rectFrom(left: number, top: number, size: CardSize): ScreenRect {
  return {
    left,
    top,
    right: left + size.width,
    bottom: top + size.height,
  }
}

function overflowArea(rect: ScreenRect, canvas: { width: number; height: number }): number {
  const width = rect.right - rect.left
  const height = rect.bottom - rect.top
  const horizontal =
    Math.max(0, -rect.left) + Math.max(0, rect.right - canvas.width)
  const vertical =
    Math.max(0, -rect.top) + Math.max(0, rect.bottom - canvas.height)
  return horizontal * height + vertical * width
}

function centerDistance(first: ScreenRect, second: ScreenRect): number {
  const firstX = (first.left + first.right) / 2
  const firstY = (first.top + first.bottom) / 2
  const secondX = (second.left + second.right) / 2
  const secondY = (second.top + second.bottom) / 2
  return Math.hypot(firstX - secondX, firstY - secondY)
}

interface Candidate {
  left: number
  top: number
  side: CardSide
  available: number
}

function sideCandidates(
  target: ScreenRect,
  canvas: { width: number; height: number },
  size: CardSize,
  gap: number,
  padding: number,
): Candidate[] {
  const available = {
    right: canvas.width - padding - target.right,
    left: target.left - padding,
    bottom: canvas.height - padding - target.bottom,
    top: target.top - padding,
  }
  const orderedSides = [
    ['right', available.right],
    ['left', available.left],
    ['bottom', available.bottom],
    ['top', available.top],
  ] as Array<['right' | 'left' | 'bottom' | 'top', number]>
  orderedSides.sort((first, second) => second[1] - first[1])

  const maxTop = Math.max(padding, canvas.height - padding - size.height)
  const maxLeft = Math.max(padding, canvas.width - padding - size.width)
  const clamp = (value: number, max: number) =>
    Math.min(Math.max(value, padding), max)

  const candidates: Candidate[] = []
  for (const [side, space] of orderedSides) {
    if (side === 'right' || side === 'left') {
      const left =
        side === 'right' ? target.right + gap : target.left - gap - size.width
      const tops = [
        (target.top + target.bottom) / 2 - size.height / 2,
        target.top,
        target.bottom - size.height,
      ]
      for (const top of tops) {
        candidates.push({ left, top, side, available: space })
        // 卡片很高时仍贴着目标的一侧，只把上下位置收回画布内。
        candidates.push({ left, top: clamp(top, maxTop), side, available: space })
      }
      continue
    }

    const top =
      side === 'bottom' ? target.bottom + gap : target.top - gap - size.height
    const lefts = [
      (target.left + target.right) / 2 - size.width / 2,
      target.left,
      target.right - size.width,
    ]
    for (const left of lefts) {
      candidates.push({ left, top, side, available: space })
      candidates.push({ left: clamp(left, maxLeft), top, side, available: space })
    }
  }
  return candidates
}

function gridCandidates(
  canvas: { width: number; height: number },
  size: CardSize,
  padding: number,
): Candidate[] {
  const maxLeft = canvas.width - padding - size.width
  const maxTop = canvas.height - padding - size.height
  if (maxLeft < padding || maxTop < padding) {
    return []
  }

  const lefts = new Set<number>([
    padding,
    Math.round((canvas.width - size.width) / 2),
    maxLeft,
  ])
  const tops = new Set<number>([
    padding,
    Math.round((canvas.height - size.height) / 2),
    maxTop,
  ])
  const stepX = Math.max(48, Math.round(size.width / 4))
  const stepY = Math.max(48, Math.round(size.height / 4))
  for (let left = padding; left <= maxLeft; left += stepX) {
    lefts.add(left)
  }
  for (let top = padding; top <= maxTop; top += stepY) {
    tops.add(top)
  }

  const candidates: Candidate[] = []
  for (const top of tops) {
    for (const left of lefts) {
      candidates.push({ left, top, side: 'auto', available: 0 })
    }
  }
  return candidates
}

/**
 * 评分优先级：不压目标 > 不出画布 > 不压其他框/✕ > 靠近目标 > 空间大的一侧。
 * 找不到完全合适的空位时，返回扣分最少的方案，避免卡片跑出画布。
 */
export function placeKnowledgeCard({
  target,
  canvas,
  size,
  obstacles = [],
  hardObstacles = [],
  padding = DEFAULT_PADDING,
  gap = DEFAULT_GAP,
}: PlacementInput): KnowledgeCardPlacement {
  const candidates = [
    ...sideCandidates(target, canvas, size, gap, padding),
    ...gridCandidates(canvas, size, padding),
  ]
  let best:
    | {
        candidate: Candidate
        rect: ScreenRect
        score: number
        obstacleOverlap: number
        hardObstacleOverlap: number
      }
    | null = null

  for (const candidate of candidates) {
    const rect = rectFrom(candidate.left, candidate.top, size)
    const targetOverlap = overlapArea(rect, target)
    const overflow = overflowArea(rect, canvas)
    const obstacleOverlap = obstacles.reduce(
      (total, obstacle) => total + overlapArea(rect, obstacle),
      0,
    )
    const hardObstacleOverlap = hardObstacles.reduce(
      (total, obstacle) => total + overlapArea(rect, obstacle),
      0,
    )
    const distance = centerDistance(rect, target)
    const score =
      targetOverlap * 1_000_000 +
      hardObstacleOverlap * 500_000 +
      overflow * 10_000 +
      obstacleOverlap * 500 +
      distance * 0.2 -
      candidate.available * 2

    if (!best || score < best.score) {
      best = { candidate, rect, score, obstacleOverlap, hardObstacleOverlap }
    }
  }

  if (!best) {
    const left = Math.max(padding, Math.min(target.right + gap, canvas.width - size.width))
    const top = Math.max(padding, Math.min(target.top, canvas.height - size.height))
    return {
      left,
      top,
      width: size.width,
      height: size.height,
      side: 'auto',
      fallback: true,
    }
  }

  const targetOverlap = overlapArea(best.rect, target)
  const outsideCanvas =
    best.rect.left < -0.5 ||
    best.rect.top < -0.5 ||
    best.rect.right > canvas.width + 0.5 ||
    best.rect.bottom > canvas.height + 0.5

  return {
    left: best.rect.left,
    top: best.rect.top,
    width: size.width,
    height: size.height,
    side: best.candidate.side,
    // 与其他目标框、红色 ✕ 或其他卡片组交叠时，即使它仍在画布内也不能算
    // “正常内嵌”；交给停靠界面统一避让，避免盖住另一个标准目标。
    fallback:
      outsideCanvas ||
      targetOverlap > 0.5 ||
      best.hardObstacleOverlap > 1,
  }
}

export function rectsOverlap(first: ScreenRect, second: ScreenRect): boolean {
  return overlapArea(first, second) > 0
}
// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-26，R6A-fix1
import type { Point } from './geometry'

/**
 * 透视示意图的固定几何。测试会检查红点确实在多边形外、绿点在内，
 * 防止文案和图形再次互相矛盾。
 */
export const PERSPECTIVE_DIAGRAM = {
  polygon: [
    { x: 175, y: 285 },
    { x: 440, y: 285 },
    { x: 365, y: 120 },
    { x: 275, y: 120 },
  ],
  detectionBox: { x: 400, y: 140, width: 120, height: 114 },
  approximateGround: { x: 460, y: 254 },
  trueContact: { x: 395, y: 254 },
} as const satisfies {
  polygon: readonly Point[]
  detectionBox: { x: number; y: number; width: number; height: number }
  approximateGround: Point
  trueContact: Point
}

export function perspectivePolygonPoints(): string {
  return PERSPECTIVE_DIAGRAM.polygon
    .map((point) => `${point.x},${point.y}`)
    .join(' ')
}
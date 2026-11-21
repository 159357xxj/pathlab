// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R3A
import type { Point } from '../../lib/geometry'

export interface CanvasMetrics {
  width: number
  height: number
  scale: number
  offsetX: number
  offsetY: number
  displayWidth: number
  displayHeight: number
}

export function fitImageToCanvas(
  width: number,
  height: number,
  imageWidth: number,
  imageHeight: number,
  padding: number,
): CanvasMetrics {
  const availableWidth = Math.max(0, width - padding * 2)
  const availableHeight = Math.max(0, height - padding * 2)
  if (availableWidth <= 0 || availableHeight <= 0 || imageWidth <= 0 || imageHeight <= 0) {
    return {
      width,
      height,
      scale: 1,
      offsetX: 0,
      offsetY: 0,
      displayWidth: 0,
      displayHeight: 0,
    }
  }
  const scale = Math.min(availableWidth / imageWidth, availableHeight / imageHeight)
  const displayWidth = imageWidth * scale
  const displayHeight = imageHeight * scale
  return {
    width,
    height,
    scale,
    offsetX: (width - displayWidth) / 2,
    offsetY: (height - displayHeight) / 2,
    displayWidth,
    displayHeight,
  }
}

export function stageToImagePoint(
  stageX: number,
  stageY: number,
  metrics: CanvasMetrics,
): Point {
  return {
    x: (stageX - metrics.offsetX) / metrics.scale,
    y: (stageY - metrics.offsetY) / metrics.scale,
  }
}

export function imageToStagePoint(point: Point, metrics: CanvasMetrics): Point {
  return {
    x: metrics.offsetX + point.x * metrics.scale,
    y: metrics.offsetY + point.y * metrics.scale,
  }
}

let measurementContext: CanvasRenderingContext2D | null = null

export function measureCanvasText(text: string): number {
  if (measurementContext === null && typeof document !== 'undefined') {
    measurementContext = document.createElement('canvas').getContext('2d')
  }
  if (measurementContext === null) {
    return text.length * 14
  }
  measurementContext.font =
    '600 14px "PingFang SC", "Microsoft YaHei", "Noto Sans SC", system-ui, sans-serif'
  return measurementContext.measureText(text).width
}

// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-26，R6A
import { describe, expect, it } from 'vitest'

import { sobelEdges, toGrayscale } from './edgeDetection'

describe('Sobel 边缘滤镜', () => {
  it('RGBA 按亮度权重转灰度', () => {
    const rgba = new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 255])
    expect(Array.from(toGrayscale(rgba, 2, 1))).toEqual([76, 150])
  })

  it('在明暗突变的竖直边界上给出更强的边缘', () => {
    const width = 7
    const height = 7
    const gray = new Uint8ClampedArray(width * height)
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        gray[y * width + x] = x < 3 ? 20 : 230
      }
    }
    const edges = sobelEdges(gray, width, height)
    const atBoundary = edges[3 * width + 3]
    const inFlatArea = edges[3 * width + 1]
    expect(atBoundary).toBeGreaterThan(200)
    expect(inFlatArea).toBeLessThan(10)
  })

  it('小于 3×3 的图片返回全零，避免越界', () => {
    const edges = sobelEdges(new Uint8ClampedArray(4), 2, 2)
    expect(Array.from(edges)).toEqual([0, 0, 0, 0])
  })
})
// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-26，R6A
/**
 * 教学页“特征提取”示意用的纯计算函数。
 * 只是 Sobel 边缘滤镜，不是神经网络内部特征，页面上必须标“教学示意”。
 */

/** RGBA 像素转灰度，使用常用亮度权重。 */
export function toGrayscale(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
): Uint8ClampedArray {
  const gray = new Uint8ClampedArray(width * height)
  for (let index = 0; index < gray.length; index += 1) {
    const offset = index * 4
    gray[index] = Math.round(
      rgba[offset] * 0.299 + rgba[offset + 1] * 0.587 + rgba[offset + 2] * 0.114,
    )
  }
  return gray
}

function grayAt(
  gray: Uint8ClampedArray,
  width: number,
  height: number,
  x: number,
  y: number,
): number {
  const clampedX = Math.min(Math.max(x, 0), width - 1)
  const clampedY = Math.min(Math.max(y, 0), height - 1)
  return gray[clampedY * width + clampedX] ?? 0
}

/**
 * 3×3 Sobel：gx 找左右变化，gy 找上下变化，再取幅值。
 * 输出 0–255 的边缘强度，越亮表示边缘越强。
 */
export function sobelEdges(
  gray: Uint8ClampedArray,
  width: number,
  height: number,
): Uint8ClampedArray {
  const output = new Uint8ClampedArray(width * height)
  if (width < 3 || height < 3) {
    return output
  }

  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const topLeft = grayAt(gray, width, height, x - 1, y - 1)
      const top = grayAt(gray, width, height, x, y - 1)
      const topRight = grayAt(gray, width, height, x + 1, y - 1)
      const left = grayAt(gray, width, height, x - 1, y)
      const right = grayAt(gray, width, height, x + 1, y)
      const bottomLeft = grayAt(gray, width, height, x - 1, y + 1)
      const bottom = grayAt(gray, width, height, x, y + 1)
      const bottomRight = grayAt(gray, width, height, x + 1, y + 1)

      const gx =
        -topLeft - 2 * left - bottomLeft + topRight + 2 * right + bottomRight
      const gy =
        -topLeft - 2 * top - topRight + bottomLeft + 2 * bottom + bottomRight
      output[y * width + x] = Math.min(255, Math.round(Math.hypot(gx, gy)))
    }
  }
  return output
}
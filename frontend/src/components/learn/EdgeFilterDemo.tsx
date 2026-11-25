// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-26，R6A
import { LoaderCircle } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { sobelEdges, toGrayscale } from '../../lib/edgeDetection'
import { DemoTag } from '../ui'

interface EdgeFilterDemoProps {
  imageUrl: string
  imageAlt: string
  title: string
  footer: string
}

const MAX_EDGE_SIDE = 900

/** 对当前图片运行一次 Canvas Sobel，输出仅供教学理解，不是网络真实特征。 */
export function EdgeFilterDemo({ imageUrl, imageAlt, title, footer }: EdgeFilterDemoProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')

  useEffect(() => {
    let active = true
    const canvas = canvasRef.current

    if (!canvas) {
      return
    }

    const image = new Image()
    image.onload = () => {
      if (!active) {
        return
      }
      try {
        const scale = Math.min(
          1,
          MAX_EDGE_SIDE / Math.max(image.naturalWidth, image.naturalHeight),
        )
        const width = Math.max(1, Math.round(image.naturalWidth * scale))
        const height = Math.max(1, Math.round(image.naturalHeight * scale))
        canvas.width = width
        canvas.height = height
        const context = canvas.getContext('2d', { willReadFrequently: true })
        if (!context) {
          throw new Error('无法创建画布')
        }
        context.drawImage(image, 0, 0, width, height)
        const pixels = context.getImageData(0, 0, width, height)
        const gray = toGrayscale(pixels.data, width, height)
        const edges = sobelEdges(gray, width, height)
        const output = context.createImageData(width, height)
        for (let index = 0; index < edges.length; index += 1) {
          // 边缘越强越黑，平坦区域保持白色，便于投影时辨认。
          const value = 255 - edges[index]
          const offset = index * 4
          output.data[offset] = value
          output.data[offset + 1] = value
          output.data[offset + 2] = value
          output.data[offset + 3] = 255
        }
        context.putImageData(output, 0, 0)
        setState('ready')
      } catch {
        if (active) {
          setState('failed')
        }
      }
    }
    image.onerror = () => {
      if (active) {
        setState('failed')
      }
    }
    image.src = imageUrl

    return () => {
      active = false
      image.onload = null
      image.onerror = null
    }
  }, [imageUrl])

  return (
    <div
      className="relative flex h-full min-h-[390px] items-center justify-center overflow-hidden rounded-card border border-line bg-panel p-4 pt-14"
      data-testid="edge-filter-demo"
      data-edge-ready={state === 'ready' ? 'true' : 'false'}
    >
      <DemoTag className="absolute left-4 top-4 z-10" />
      {state === 'loading' ? (
        <span className="inline-flex items-center gap-2 text-sm text-secondary">
          <LoaderCircle className="size-4 animate-spin text-brand-ink" aria-hidden="true" />
          正在计算边缘…
        </span>
      ) : null}
      {state === 'failed' ? (
        <p className="text-sm text-secondary">边缘滤镜暂时无法生成，请换一张图片。</p>
      ) : null}
      <canvas
        ref={canvasRef}
        data-testid="sobel-canvas"
        role="img"
        aria-label={`${title}：${imageAlt}的 Sobel 边缘检测教学示意`}
        className={`max-h-full max-w-full rounded-control border border-line bg-surface shadow-card ${
          state === 'ready' ? 'block' : 'hidden'
        }`}
      />
      <p className="absolute bottom-3 left-4 text-sm text-secondary">{footer}</p>
    </div>
  )
}
// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-22，R4A；修改：R4A-fix1 2026-11-22；修改：R4A-fix2 2026-11-22
import { ArrowRight, ImageOff, LoaderCircle, Star } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Image as KonvaImage, Layer, Line, Rect, Stage } from 'react-konva'

import { CANVAS_COLORS, STATUS_CANVAS_COLORS } from '../../config/canvas'
import { DEFAULT_DISPLAY_THRESHOLD } from '../../config/detection'
import type { Sample } from '../../content/schema'
import {
  featuredSample,
  loadSample,
  loadSampleIndex,
  sampleImageSrc,
} from '../../lib/samples'
import { useCanvasImage } from '../canvas/useCanvasImage'
import { useElementSize } from '../canvas/useElementSize'
import { fitImageToCanvas } from '../canvas/canvasGeometry'
import { Card, DemoTag } from '../ui'

function SamplePreviewCanvas({ sample }: { sample: Sample }) {
  const { ref, size } = useElementSize<HTMLDivElement>()
  const { image, failed } = useCanvasImage(sampleImageSrc(sample.image))
  const metrics = fitImageToCanvas(
    size.width,
    size.height,
    sample.width,
    sample.height,
    12,
  )
  const visibleDetections = sample.detections.filter(
    (detection) => detection.confidence >= DEFAULT_DISPLAY_THRESHOLD,
  )

  return (
    <div
      ref={ref}
      className="relative aspect-[4/3] w-full overflow-hidden bg-panel"
      data-testid="home-featured-canvas"
      data-detection-count={visibleDetections.length}
      data-image-ready={image ? 'true' : 'false'}
      role="img"
      aria-label={`${sample.title}：黄色盲道区域和 ${visibleDetections.length} 个检测框`}
    >
      {size.width > 0 && size.height > 0 ? (
        <Stage width={size.width} height={size.height} listening={false}>
          <Layer>
            <Rect width={size.width} height={size.height} fill={CANVAS_COLORS.surface2} />
            {image ? (
              <KonvaImage
                image={image}
                x={metrics.offsetX}
                y={metrics.offsetY}
                width={metrics.displayWidth}
                height={metrics.displayHeight}
              />
            ) : null}
            {sample.polygons.map((polygon, polygonIndex) => (
              <Line
                key={`featured-polygon-${polygonIndex}`}
                points={polygon.flatMap(([x, y]) => [
                  metrics.offsetX + x * metrics.scale,
                  metrics.offsetY + y * metrics.scale,
                ])}
                closed
                fill={CANVAS_COLORS.polygonFill}
                stroke={CANVAS_COLORS.brand}
                strokeWidth={2}
              />
            ))}
            {visibleDetections.map((detection) => {
              const [x1, y1, x2, y2] = detection.box
              return (
                <Rect
                  key={`featured-box-${detection.id}`}
                  x={metrics.offsetX + Math.min(x1, x2) * metrics.scale}
                  y={metrics.offsetY + Math.min(y1, y2) * metrics.scale}
                  width={Math.abs(x2 - x1) * metrics.scale}
                  height={Math.abs(y2 - y1) * metrics.scale}
                  stroke={STATUS_CANVAS_COLORS[detection.status]}
                  strokeWidth={2.5}
                />
              )
            })}
          </Layer>
        </Stage>
      ) : null}

      {sample.placeholder ? (
        <DemoTag
          text="教学示意 · 占位示例"
          className="absolute left-3 top-3 bg-surface/95 shadow-card"
        />
      ) : null}
      {!image && !failed ? (
        <span className="absolute inset-0 flex items-center justify-center bg-surface/50">
          <LoaderCircle className="size-5 animate-spin text-brand-ink" aria-hidden="true" />
        </span>
      ) : null}
      {failed ? (
        <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-panel text-sm text-secondary">
          <ImageOff className="size-5" aria-hidden="true" />
          案例图片加载失败
        </span>
      ) : null}
    </div>
  )
}

export function FeaturedSampleCard() {
  const [sample, setSample] = useState<Sample | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    loadSampleIndex()
      .then((entries) => {
        const entry = featuredSample(entries)
        if (!entry) {
          throw new Error('还没有精选示例。')
        }
        return loadSample(entry.id)
      })
      .then((loaded) => {
        if (active) {
          setSample(loaded)
        }
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(reason instanceof Error ? reason.message : '示例加载失败。')
        }
      })
    return () => {
      active = false
    }
  }, [])

  if (error) {
    return (
      <Card className="flex aspect-[4/3] flex-col items-center justify-center text-center">
        <ImageOff className="size-6 text-secondary" aria-hidden="true" />
        <p className="mt-3 font-semibold text-primary">示例案例暂时打不开</p>
        <p className="mt-1 max-w-sm text-sm text-secondary">{error}</p>
        <Link
          to="/detect"
          className="mt-4 text-sm font-semibold text-brand-ink hover:underline"
        >
          仍可进入检测页上传照片
        </Link>
      </Card>
    )
  }

  if (!sample) {
    return (
      <Card padded={false} className="overflow-hidden">
        <div className="flex aspect-[4/3] items-center justify-center bg-panel">
          <div className="flex items-center gap-2 text-sm text-secondary">
            <LoaderCircle className="size-5 animate-spin text-brand-ink" aria-hidden="true" />
            正在读取首页示例…
          </div>
        </div>
      </Card>
    )
  }

  return (
    <Card
      padded={false}
      className="group overflow-hidden"
      data-testid="home-featured-sample"
      data-sample-id={sample.id}
    >
      <Link
        to={`/detect?sample=${sample.id}`}
        className="block focus-visible:outline-none"
        aria-label={`打开预设示例：${sample.title}`}
      >
        <div className="relative overflow-hidden">
          <SamplePreviewCanvas sample={sample} />
          <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-pill bg-surface/95 px-2.5 py-1 text-sm font-medium text-brand-ink shadow-card">
            <Star className="size-3.5" aria-hidden="true" />
            精选示例
          </span>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-primary/75 to-transparent px-5 pb-4 pt-12 text-surface">
            <p className="text-lg font-semibold">{sample.title}</p>
            <p className="mt-1 text-sm leading-relaxed text-surface/90">{sample.description}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface px-5 py-4">
          <span className="flex flex-wrap gap-2">
            {sample.placeholder ? (
              <span className="rounded-pill bg-info-soft px-2.5 py-1 text-sm text-info-ink">
                占位示例
              </span>
            ) : null}
            <span className="rounded-pill bg-panel px-2.5 py-1 text-sm text-secondary">
              不连接后端也能看
            </span>
          </span>
          <span className="inline-flex items-center gap-1 text-sm font-semibold text-brand-ink group-hover:underline">
            在检测页打开
            <ArrowRight className="size-4" aria-hidden="true" />
          </span>
        </div>
      </Link>
    </Card>
  )
}
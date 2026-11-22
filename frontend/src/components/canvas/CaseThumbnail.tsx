// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-22，R3B
import { Image as ImageIcon } from 'lucide-react'
import { Image as KonvaImage, Layer, Line, Rect, Stage } from 'react-konva'

import { CANVAS_COLORS, STATUS_CANVAS_COLORS } from '../../config/canvas'
import { useLiveDetections } from '../../lib/useLiveDetections'
import { useCaseStore } from '../../store/caseStore'
import { fitImageToCanvas } from './canvasGeometry'
import { useCanvasImage } from './useCanvasImage'
import { useElementSize } from './useElementSize'

export function CaseThumbnail() {
  const { ref, size } = useElementSize<HTMLDivElement>()
  const imageUrl = useCaseStore((state) => state.imageUrl)
  const imageWidth = useCaseStore((state) => state.imageWidth)
  const imageHeight = useCaseStore((state) => state.imageHeight)
  const polygons = useCaseStore((state) => state.polygons)
  const threshold = useCaseStore((state) => state.threshold)
  const detections = useLiveDetections()
  const { image, failed } = useCanvasImage(imageUrl)

  const metrics = fitImageToCanvas(size.width, size.height, imageWidth, imageHeight, 0)
  const visible =
    detections?.filter((target) => target.confidence >= threshold) ?? []

  return (
    <div
      ref={ref}
      className="relative h-[160px] w-full overflow-hidden rounded-card border border-line bg-panel"
      data-testid="learn-case-thumbnail"
      data-detection-count={visible.length}
      role="img"
      aria-label={`当前案例缩略图，包含盲道和 ${visible.length} 个检测框`}
    >
      {size.width > 0 && size.height > 0 && (
        <Stage width={size.width} height={size.height} listening={false}>
          <Layer>
            <Rect
              width={size.width}
              height={size.height}
              fill={CANVAS_COLORS.surface2}
            />
            {image && (
              <KonvaImage
                image={image}
                x={metrics.offsetX}
                y={metrics.offsetY}
                width={metrics.displayWidth}
                height={metrics.displayHeight}
              />
            )}
            {polygons.map((polygon) => (
              <Line
                key={`thumb-polygon-${polygon.id}`}
                points={polygon.points.flatMap((point) => [
                  metrics.offsetX + point.x * metrics.scale,
                  metrics.offsetY + point.y * metrics.scale,
                ])}
                closed
                fill={CANVAS_COLORS.polygonFill}
                stroke={CANVAS_COLORS.brand}
                strokeWidth={2}
              />
            ))}
            {visible.map((target) => {
              const [x1, y1, x2, y2] = target.box
              return (
                <Rect
                  key={`thumb-box-${target.id}`}
                  x={metrics.offsetX + Math.min(x1, x2) * metrics.scale}
                  y={metrics.offsetY + Math.min(y1, y2) * metrics.scale}
                  width={Math.abs(x2 - x1) * metrics.scale}
                  height={Math.abs(y2 - y1) * metrics.scale}
                  stroke={STATUS_CANVAS_COLORS[target.status]}
                  strokeWidth={2}
                />
              )
            })}
          </Layer>
        </Stage>
      )}

      {!image && (
        <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm text-muted">
          <ImageIcon className="size-6" aria-hidden="true" />
          {failed ? '图片加载失败' : '正在载入缩略图…'}
        </span>
      )}
    </div>
  )
}
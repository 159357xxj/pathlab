// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R3A
import type { KonvaEventObject } from 'konva/lib/Node'
import { Pencil } from 'lucide-react'
import { useState } from 'react'
import { Image as KonvaImage, Layer, Rect, Stage } from 'react-konva'

import { CANVAS_COLORS, CANVAS_PADDING } from '../../config/canvas'
import { newEdgeCrossesPolyline, type Point } from '../../lib/geometry'
import { useCaseStore } from '../../store/caseStore'
import { BlindPathLayer } from './BlindPathLayer'
import { DetectionBoxes } from './DetectionBoxes'
import { fitImageToCanvas, stageToImagePoint } from './canvasGeometry'
import { useCanvasImage } from './useCanvasImage'
import { useElementSize } from './useElementSize'

interface DetectCanvasProps {
  onBlocked: (message: string) => void
}

function distance(first: Point, second: Point): number {
  return Math.hypot(first.x - second.x, first.y - second.y)
}

export function DetectCanvas({ onBlocked }: DetectCanvasProps) {
  const { ref, size } = useElementSize<HTMLDivElement>()
  const imageUrl = useCaseStore((state) => state.imageUrl)
  const imageWidth = useCaseStore((state) => state.imageWidth)
  const imageHeight = useCaseStore((state) => state.imageHeight)
  const isDrawing = useCaseStore((state) => state.isDrawing)
  const draftPoints = useCaseStore((state) => state.draftPoints)
  const showImage = useCaseStore((state) => state.layers.image)
  const setEditingPolygon = useCaseStore((state) => state.setEditingPolygon)
  const setSelectedTarget = useCaseStore((state) => state.setSelectedTarget)
  const addDraftPoint = useCaseStore((state) => state.addDraftPoint)
  const finishDrawing = useCaseStore((state) => state.finishDrawing)

  const { image, failed } = useCanvasImage(imageUrl)
  const [pointer, setPointer] = useState<Point | null>(null)

  const metrics = fitImageToCanvas(
    size.width,
    size.height,
    imageWidth,
    imageHeight,
    CANVAS_PADDING,
  )

  const finishCurrent = () => {
    const result = finishDrawing()
    if (result === 'crossing') {
      onBlocked('盲道区域的边线不能交叉')
    } else if (result === 'zero-area') {
      onBlocked('盲道区域的面积为 0，请调整顶点')
    }
  }

  const addPointAt = (point: Point) => {
    if (
      point.x < 0 ||
      point.y < 0 ||
      point.x > imageWidth ||
      point.y > imageHeight
    ) {
      return
    }

    const first = draftPoints[0]
    if (first && draftPoints.length >= 3 && distance(point, first) <= 10 / metrics.scale) {
      finishCurrent()
      return
    }

    const last = draftPoints[draftPoints.length - 1]
    if (last && distance(point, last) <= 2 / metrics.scale) {
      return
    }

    const candidate = [...draftPoints, point]
    if (newEdgeCrossesPolyline(candidate)) {
      onBlocked('盲道区域的边线不能交叉')
      return
    }
    addDraftPoint(point)
  }

  const handleStageClick = (event: KonvaEventObject<MouseEvent>) => {
    if (event.evt.detail > 1) {
      return
    }
    const stage = event.target.getStage()
    const position = stage?.getPointerPosition()
    if (isDrawing) {
      if (position) {
        addPointAt(stageToImagePoint(position.x, position.y, metrics))
      }
      return
    }
    const targetName = event.target.name()
    if (
      event.target === event.target.getStage() ||
      targetName === 'photo' ||
      targetName === 'canvas-background'
    ) {
      setEditingPolygon(null)
      setSelectedTarget(null)
    }
  }

  const handleDoubleClick = (event: KonvaEventObject<MouseEvent>) => {
    if (!isDrawing) {
      return
    }
    event.evt.preventDefault()
    finishCurrent()
  }

  const handleMouseMove = (event: KonvaEventObject<MouseEvent>) => {
    if (!isDrawing) {
      return
    }
    const stage = event.target.getStage()
    const position = stage?.getPointerPosition()
    if (position) {
      setPointer(stageToImagePoint(position.x, position.y, metrics))
    }
  }

  if (failed) {
    return (
      <div className="flex h-full min-h-[280px] items-center justify-center px-6 text-center">
        <p className="text-sm text-secondary">图片加载失败，请重新上传一张 JPG 或 PNG 图片。</p>
      </div>
    )
  }

  return (
    <div
      ref={ref}
      className={`relative h-full w-full overflow-hidden rounded-control bg-panel ${
        isDrawing ? 'cursor-crosshair' : ''
      }`}
      data-testid="detect-stage"
      data-image-ready={image ? 'true' : 'false'}
      aria-label="盲道标注画布"
      role="img"
    >
      {size.width > 0 && size.height > 0 && (
        <Stage
          width={size.width}
          height={size.height}
          onClick={handleStageClick}
          onDblClick={handleDoubleClick}
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setPointer(null)}
        >
          <Layer>
            <Rect
              name="canvas-background"
              width={size.width}
              height={size.height}
              fill={CANVAS_COLORS.surface2}
            />
            {image && showImage && (
              <KonvaImage
                name="photo"
                image={image}
                x={metrics.offsetX}
                y={metrics.offsetY}
                width={metrics.displayWidth}
                height={metrics.displayHeight}
              />
            )}
          </Layer>
          <Layer>
            <BlindPathLayer
              metrics={metrics}
              pointer={pointer}
              onBlocked={onBlocked}
              onFinish={finishCurrent}
            />
            <DetectionBoxes metrics={metrics} />
          </Layer>
        </Stage>
      )}

      {isDrawing && (
        <div
          className="pointer-events-none absolute left-1/2 top-3 z-10 flex -translate-x-1/2 items-center gap-2 rounded-pill border border-brand/40 bg-brand-soft/95 px-3 py-1.5 text-sm font-medium text-brand-ink shadow-card"
          data-testid="draw-hint"
        >
          <Pencil className="size-4" aria-hidden="true" />
          单击添加顶点，点击起点或双击完成，Esc 取消
        </div>
      )}
    </div>
  )
}

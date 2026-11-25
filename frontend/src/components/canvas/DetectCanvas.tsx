// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R3A；修改：R3A-fix1 2026-11-21；修改：R3A-fix2 2026-11-22；修改：R3B 2026-11-22；修改：R3B-fix1 2026-11-22；修改：R4A 2026-11-22；修改：R5A-fix4 2026-11-25；修改：R5A-fix5 2026-11-25
import type { KonvaEventObject } from 'konva/lib/Node'
import { Pencil, WifiOff } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { MouseEvent as ReactMouseEvent } from 'react'
import { Image as KonvaImage, Layer, Rect, Stage } from 'react-konva'

import { CANVAS_COLORS, CANVAS_PADDING } from '../../config/canvas'
import { newEdgeCrossesPolyline, type Point } from '../../lib/geometry'
import { useCaseStore } from '../../store/caseStore'
import { DemoTag } from '../ui'
import { BlindPathHandles } from './BlindPathHandles'
import { BlindPathLayer } from './BlindPathLayer'
import { DetectionBoxes } from './DetectionBoxes'
import { SampleErrorBadges } from './SampleErrorBadges'
import { fitImageToCanvas, stageToImagePoint } from './canvasGeometry'
import { useCanvasImage } from './useCanvasImage'
import { useElementSize } from './useElementSize'

interface DetectCanvasProps {
  onBlocked: (message: string) => void
}

/** 判定“真正的双击”：两次点击间隔不超过 350ms，且位置几乎重合。 */
const DOUBLE_CLICK_MS = 350
const DOUBLE_CLICK_SLOP_PX = 6
/** 点到起点附近（屏幕像素）即视为闭合。 */
const CLOSE_TO_START_PX = 10
/** 上一次点击与这一次几乎重合时，不再重复加点。 */
const SAME_POINT_PX = 2

function distanceInImage(first: Point, second: Point, scale: number): number {
  return Math.hypot(first.x - second.x, first.y - second.y) * scale
}

export function DetectCanvas({ onBlocked }: DetectCanvasProps) {
  const { ref, size } = useElementSize<HTMLDivElement>()
  const imageUrl = useCaseStore((state) => state.imageUrl)
  const imageWidth = useCaseStore((state) => state.imageWidth)
  const imageHeight = useCaseStore((state) => state.imageHeight)
  const isDrawing = useCaseStore((state) => state.isDrawing)
  const draftPoints = useCaseStore((state) => state.draftPoints)
  const showImage = useCaseStore((state) => state.layers.image)
  const sample = useCaseStore((state) => state.sample)
  const detections = useCaseStore((state) => state.detections)
  const threshold = useCaseStore((state) => state.threshold)
  const selectedTargetId = useCaseStore((state) => state.selectedTargetId)
  const hoveredTargetId = useCaseStore((state) => state.hoveredTargetId)
  const setEditingPolygon = useCaseStore((state) => state.setEditingPolygon)
  const setSelectedTarget = useCaseStore((state) => state.setSelectedTarget)
  const addDraftPoint = useCaseStore((state) => state.addDraftPoint)
  const finishDrawing = useCaseStore((state) => state.finishDrawing)

  const { image, failed } = useCanvasImage(imageUrl)
  const [pointer, setPointer] = useState<Point | null>(null)
  const lastClick = useRef<{ at: number; clientX: number; clientY: number } | null>(null)

  const metrics = fitImageToCanvas(
    size.width,
    size.height,
    imageWidth,
    imageHeight,
    CANVAS_PADDING,
  )
  const visibleDetectionCount =
    detections?.filter((target) => target.confidence >= threshold).length ?? 0
  const highlightedTargetId = hoveredTargetId ?? selectedTargetId

  // 每次开始或结束绘制都清掉上一次的点击记录，避免跨越两笔时误判成双击。
  useEffect(() => {
    lastClick.current = null
  }, [isDrawing])

  const finishCurrent = () => {
    lastClick.current = null
    const result = finishDrawing()
    if (result === 'crossing') {
      onBlocked('盲道区域的边线不能交叉')
    } else if (result === 'zero-area') {
      onBlocked('盲道区域的面积为 0，请调整顶点')
    }
  }

  const addPointAt = (point: Point): 'added' | 'closed' | 'ignored' => {
    if (point.x < 0 || point.y < 0 || point.x > imageWidth || point.y > imageHeight) {
      return 'ignored'
    }

    const first = draftPoints[0]
    if (
      first &&
      draftPoints.length >= 3 &&
      distanceInImage(point, first, metrics.scale) <= CLOSE_TO_START_PX
    ) {
      finishCurrent()
      return 'closed'
    }

    const last = draftPoints[draftPoints.length - 1]
    if (last && distanceInImage(point, last, metrics.scale) <= SAME_POINT_PX) {
      return 'ignored'
    }

    const candidate = [...draftPoints, point]
    if (newEdgeCrossesPolyline(candidate)) {
      onBlocked('盲道区域的边线不能交叉')
      return 'ignored'
    }
    addDraftPoint(point)
    return 'added'
  }

  /**
   * 绘制时用 DOM 点击自己判断单击还是双击。
   * 不再依赖 Konva 的全局双击窗口（默认 400ms），也不会因为草稿圆点吃掉第二击而丢失闭合。
   */
  const handleContainerClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (!isDrawing) {
      return
    }
    const rect = event.currentTarget.getBoundingClientRect()
    const point = stageToImagePoint(
      event.clientX - rect.left,
      event.clientY - rect.top,
      metrics,
    )
    const previous = lastClick.current
    const isDouble =
      previous !== null &&
      event.timeStamp - previous.at <= DOUBLE_CLICK_MS &&
      Math.hypot(event.clientX - previous.clientX, event.clientY - previous.clientY) <=
        DOUBLE_CLICK_SLOP_PX

    lastClick.current = { at: event.timeStamp, clientX: event.clientX, clientY: event.clientY }

    if (isDouble) {
      finishCurrent()
      return
    }
    addPointAt(point)
  }

  const handleOverlayMouseMove = (event: ReactMouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    setPointer(
      stageToImagePoint(event.clientX - rect.left, event.clientY - rect.top, metrics),
    )
  }

  const handleStageClick = (event: KonvaEventObject<MouseEvent>) => {
    if (isDrawing) {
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
    <div className="flex h-full w-full flex-col rounded-control bg-panel">
      {sample?.placeholder ? (
        <div
          data-testid="sample-label-bar"
          className="relative z-30 flex shrink-0 flex-wrap items-center gap-2 px-3 pb-2 pt-3"
        >
          <span
            data-testid="teaching-schematic-tag"
            className="inline-flex shrink-0"
          >
            <DemoTag
              text="教学示意 · 占位示例，待替换为真实照片"
              className="whitespace-nowrap"
            />
          </span>
          <span className="inline-flex items-center gap-2 rounded-pill bg-brand-soft px-3 py-1 text-sm font-semibold text-brand-ink shadow-card">
            <WifiOff className="size-3.5" aria-hidden="true" />
            预设示例 · 离线可用
          </span>
        </div>
      ) : null}

      <div
        ref={ref}
        className={`relative min-h-0 flex-1 ${
          isDrawing ? 'cursor-crosshair' : ''
        }`}
        data-testid="detect-stage"
        data-image-ready={image ? 'true' : 'false'}
        data-draft-count={draftPoints.length}
        data-is-drawing={isDrawing ? 'true' : 'false'}
        data-image-rect={`${Math.round(metrics.offsetX)},${Math.round(metrics.offsetY)},${Math.round(metrics.displayWidth)},${Math.round(metrics.displayHeight)}`}
        data-visible-boxes={visibleDetectionCount}
        data-highlighted-target={highlightedTargetId ?? ''}
        data-sample-id={sample?.id ?? ''}
        data-offline-sample={sample ? 'true' : 'false'}
        aria-label="盲道标注画布"
        role="group"
      >
        <div className="absolute inset-0 overflow-hidden rounded-control">
          {size.width > 0 && size.height > 0 && (
            <Stage
              width={size.width}
              height={size.height}
              onClick={handleStageClick}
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
                <BlindPathLayer metrics={metrics} pointer={pointer} />
                <DetectionBoxes metrics={metrics} />
                <BlindPathHandles metrics={metrics} onBlocked={onBlocked} />
              </Layer>
            </Stage>
          )}
        </div>

        {sample && !sample.placeholder ? (
          <div className="pointer-events-none absolute left-3 top-3 z-20 flex max-w-[calc(100%-1.5rem)] flex-col items-start gap-2">
            <span className="inline-flex items-center gap-2 rounded-pill bg-brand-soft px-3 py-1 text-sm font-semibold text-brand-ink shadow-card">
              <WifiOff className="size-3.5" aria-hidden="true" />
              预设示例 · 离线可用
            </span>
          </div>
        ) : null}

        {sample ? <SampleErrorBadges key={sample.id} metrics={metrics} /> : null}

        {/* 绘制时接管点击：覆盖层只监听点击，不遮挡画布上的悬停预览 */}
        {isDrawing && (
          <div
            className="absolute inset-0 z-10 cursor-crosshair"
            data-testid="draw-click-layer"
            onClick={handleContainerClick}
            onMouseMove={handleOverlayMouseMove}
            onMouseLeave={() => setPointer(null)}
            aria-hidden="true"
          />
        )}

        {isDrawing && (
          <div
            className="pointer-events-none absolute left-1/2 top-3 z-20 flex -translate-x-1/2 items-center gap-2 rounded-pill border border-brand/40 bg-brand-soft/95 px-3 py-2 text-sm font-medium text-brand-ink shadow-card"
            data-testid="draw-hint"
          >
            <Pencil className="size-4" aria-hidden="true" />
            单击添加顶点，点击起点或双击完成，Esc 取消
          </div>
        )}
      </div>
    </div>
  )
}

// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-23，R4B
import type { KonvaEventObject } from 'konva/lib/Node'
import type { Stage as StageType } from 'konva/lib/Stage'
import { MousePointer2, Pencil } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { MouseEvent as ReactMouseEvent } from 'react'
import { Circle, Group, Image as KonvaImage, Layer, Rect, Stage, Text } from 'react-konva'

import { CANVAS_COLORS, CANVAS_PADDING } from '../../config/canvas'
import type { DetectionTargetData, GroundTruth } from '../../content/schema'
import type { SampleComparison } from '../../lib/compare'
import {
  BOX_HANDLES,
  boxFromDrag,
  handlePoint,
  resizeBox,
} from '../../lib/authorSample'
import {
  clampPoint,
  newEdgeCrossesPolyline,
  type Box,
  type Point,
} from '../../lib/geometry'
import { useCaseStore } from '../../store/caseStore'
import { BlindPathHandles } from '../canvas/BlindPathHandles'
import { BlindPathLayer } from '../canvas/BlindPathLayer'
import {
  fitImageToCanvas,
  measureCanvasText,
  stageToImagePoint,
  type CanvasMetrics,
} from '../canvas/canvasGeometry'
import { useCanvasImage } from '../canvas/useCanvasImage'
import { useElementSize } from '../canvas/useElementSize'

interface AuthorCanvasProps {
  detections: readonly DetectionTargetData[]
  comparison: SampleComparison | null
  groundTruth: readonly GroundTruth[]
  selectedGroundTruthId: string | null
  onSelectGroundTruth: (id: string | null) => void
  onCreateGroundTruth: (box: Box) => void
  onResizeGroundTruth: (id: string, box: Box) => void
  onBlocked: (message: string) => void
}

const DOUBLE_CLICK_MS = 350
const DOUBLE_CLICK_SLOP_PX = 6
const CLOSE_TO_START_PX = 10
const SAME_POINT_PX = 2
const LABEL_HEIGHT = 24
const LABEL_FONT_SIZE = 14
const LABEL_PADDING = 8

function distanceInImage(first: Point, second: Point, scale: number): number {
  return Math.hypot(first.x - second.x, first.y - second.y) * scale
}

function screenRect(box: Box, metrics: CanvasMetrics) {
  const [x1, y1, x2, y2] = box
  return {
    left: metrics.offsetX + Math.min(x1, x2) * metrics.scale,
    top: metrics.offsetY + Math.min(y1, y2) * metrics.scale,
    width: Math.abs(x2 - x1) * metrics.scale,
    height: Math.abs(y2 - y1) * metrics.scale,
  }
}

function labelPosition(
  rect: { left: number; top: number; width: number; height: number },
  labelWidth: number,
  metrics: CanvasMetrics,
  placement: 'top' | 'below' | 'inside-bottom' = 'top',
) {
  const imageRight = metrics.offsetX + metrics.displayWidth
  const imageBottom = metrics.offsetY + metrics.displayHeight
  let left = Math.min(
    Math.max(rect.left, metrics.offsetX + 2),
    Math.max(metrics.offsetX + 2, imageRight - labelWidth - 2),
  )
  let top =
    placement === 'below'
      ? rect.top + rect.height + 8
      : placement === 'inside-bottom'
        ? rect.top + rect.height - LABEL_HEIGHT - 6
        : rect.top - LABEL_HEIGHT - 4
  if (placement === 'top' && top < metrics.offsetY + 2) {
    top = rect.top + 4
  }
  if (placement === 'below' && top + LABEL_HEIGHT > imageBottom - 2) {
    top = rect.top + 4
  }
  top = Math.min(
    Math.max(top, metrics.offsetY + 2),
    Math.max(metrics.offsetY + 2, imageBottom - LABEL_HEIGHT - 2),
  )
  left = Math.min(
    Math.max(left, metrics.offsetX + 2),
    Math.max(metrics.offsetX + 2, imageRight - labelWidth - 2),
  )
  return { left, top }
}

function labelWidthFor(text: string, metrics: CanvasMetrics): number {
  return Math.min(
    measureCanvasText(text) + LABEL_PADDING * 2,
    Math.max(0, metrics.displayWidth - 4),
  )
}

function judgementSuffix(
  comparison: SampleComparison | null,
  detectionId: string,
): string {
  const item = comparison?.detections.find(
    (entry) => entry.detection.id === detectionId,
  )
  if (!item) {
    return ''
  }
  if (item.occupancy?.matches === false) {
    return item.issues.includes('false_positive')
      ? ' · 误检'
      : item.issues.includes('wrong_class')
        ? ' · 类别错'
        : item.issues.includes('offset')
          ? ' · 偏了'
          : ' · 占用不一致'
  }
  if (item.judgement === 'false_positive') {
    return ' · 误检'
  }
  if (item.judgement === 'wrong_class') {
    return ' · 类别错'
  }
  if (item.judgement === 'offset') {
    return ' · 偏了'
  }
  return ''
}

function judgementColor(
  comparison: SampleComparison | null,
  detectionId: string,
): string {
  const item = comparison?.detections.find(
    (entry) => entry.detection.id === detectionId,
  )
  if (!item) {
    return CANVAS_COLORS.info
  }
  if (
    item.judgement === 'false_positive' ||
    item.judgement === 'wrong_class'
  ) {
    return CANVAS_COLORS.suspected
  }
  if (item.judgement === 'offset') {
    return CANVAS_COLORS.review
  }
  return CANVAS_COLORS.info
}

function groundTruthState(
  comparison: SampleComparison | null,
  groundTruthId: string,
): { color: string; suffix: string } {
  const item = comparison?.groundTruth.find(
    (entry) => entry.groundTruth.id === groundTruthId,
  )
  if (!item) {
    return { color: CANVAS_COLORS.text, suffix: '' }
  }
  if (item.issues.includes('missed')) {
    return {
      color: CANVAS_COLORS.suspected,
      suffix: item.unknownClass ? ' · 漏检 / 模型不认识' : ' · 漏检',
    }
  }
  if (item.hasOverlapCandidate && !item.detected) {
    return { color: CANVAS_COLORS.review, suffix: ' · 偏了' }
  }
  return { color: CANVAS_COLORS.clear, suffix: ' · 已检出' }
}

/**
 * /author 的画布：
 * 盲道绘制直接复用 R3 的 BlindPathLayer / BlindPathHandles 与 caseStore；
 * 标准框支持点击选中、拖四角和四边调整、在空白处按住拖动新建。
 */
export function AuthorCanvas({
  detections,
  comparison,
  groundTruth,
  selectedGroundTruthId,
  onSelectGroundTruth,
  onCreateGroundTruth,
  onResizeGroundTruth,
  onBlocked,
}: AuthorCanvasProps) {
  const { ref, size } = useElementSize<HTMLDivElement>()
  const imageUrl = useCaseStore((state) => state.imageUrl)
  const imageWidth = useCaseStore((state) => state.imageWidth)
  const imageHeight = useCaseStore((state) => state.imageHeight)
  const isDrawing = useCaseStore((state) => state.isDrawing)
  const draftPoints = useCaseStore((state) => state.draftPoints)
  const polygons = useCaseStore((state) => state.polygons)
  const editingPolygonId = useCaseStore((state) => state.editingPolygonId)
  const addDraftPoint = useCaseStore((state) => state.addDraftPoint)
  const finishDrawing = useCaseStore((state) => state.finishDrawing)
  const setEditingPolygon = useCaseStore((state) => state.setEditingPolygon)

  const { image, failed } = useCanvasImage(imageUrl)
  const [pointer, setPointer] = useState<Point | null>(null)
  const [boxDraft, setBoxDraft] = useState<{ start: Point; current: Point } | null>(
    null,
  )
  const lastClick = useRef<{ at: number; clientX: number; clientY: number } | null>(
    null,
  )
  const lastValidBox = useRef<Box | null>(null)
  const stageRef = useRef<StageType | null>(null)

  const metrics = fitImageToCanvas(
    size.width,
    size.height,
    imageWidth,
    imageHeight,
    CANVAS_PADDING,
  )
  const selectedGroundTruth = groundTruth.find(
    (item) => item.id === selectedGroundTruthId,
  )
  const selectedPolygon = polygons.find(
    (polygon) => polygon.id === editingPolygonId,
  )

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
    } else if (result === 'too-few') {
      onBlocked('至少需要 3 个顶点')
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
      Math.hypot(
        event.clientX - previous.clientX,
        event.clientY - previous.clientY,
      ) <= DOUBLE_CLICK_SLOP_PX
    lastClick.current = {
      at: event.timeStamp,
      clientX: event.clientX,
      clientY: event.clientY,
    }
    if (isDouble) {
      finishCurrent()
      return
    }
    addPointAt(point)
  }

  const handleOverlayMouseMove = (event: ReactMouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    setPointer(
      stageToImagePoint(
        event.clientX - rect.left,
        event.clientY - rect.top,
        metrics,
      ),
    )
  }

  const pointerImagePoint = (): Point | null => {
    const stage = stageRef.current
    const position = stage?.getPointerPosition()
    if (!position) {
      return null
    }
    return stageToImagePoint(position.x, position.y, metrics)
  }

  const insideImage = (point: Point): boolean =>
    point.x >= 0 &&
    point.y >= 0 &&
    point.x <= imageWidth &&
    point.y <= imageHeight

  const handleStageMouseDown = (event: KonvaEventObject<MouseEvent>) => {
    if (isDrawing) {
      return
    }
    if (event.evt.button !== 0) {
      return
    }
    const target = event.target
    const targetName = target.name()
    const allowed =
      target === target.getStage() ||
      targetName === 'photo' ||
      targetName === 'canvas-background'
    if (!allowed) {
      return
    }
    const point = pointerImagePoint()
    if (!point || !insideImage(point)) {
      return
    }
    setEditingPolygon(null)
    onSelectGroundTruth(null)
    setBoxDraft({ start: point, current: point })
  }

  const handleStageMouseMove = () => {
    const point = pointerImagePoint()
    if (!point) {
      return
    }
    if (isDrawing) {
      setPointer(point)
      return
    }
    if (boxDraft) {
      setBoxDraft({
        ...boxDraft,
        current: clampPoint(point, imageWidth, imageHeight),
      })
    }
  }

  const handleStageMouseUp = () => {
    if (!boxDraft) {
      return
    }
    const box = boxFromDrag(
      boxDraft.start,
      boxDraft.current,
      imageWidth,
      imageHeight,
    )
    setBoxDraft(null)
    if (box) {
      onCreateGroundTruth(box)
    }
  }

  const handleStageMouseLeave = () => {
    setPointer(null)
    setBoxDraft(null)
  }

  if (failed) {
    return (
      <div className="flex h-full min-h-[280px] items-center justify-center px-6 text-center">
        <p className="text-sm text-secondary">
          图片加载失败，请重新选择一张 JPG 或 PNG 图片。
        </p>
      </div>
    )
  }

  const draftBox = boxDraft
    ? boxFromDrag(boxDraft.start, boxDraft.current, imageWidth, imageHeight, 0)
    : null
  const draftRect = draftBox ? screenRect(draftBox, metrics) : null

  return (
    <div
      ref={ref}
      className="relative h-full w-full cursor-crosshair overflow-hidden rounded-control bg-panel"
      data-testid="author-stage"
      data-image-ready={image ? 'true' : 'false'}
      data-draft-count={draftPoints.length}
      data-is-drawing={isDrawing ? 'true' : 'false'}
      data-image-rect={`${Math.round(metrics.offsetX)},${Math.round(metrics.offsetY)},${Math.round(metrics.displayWidth)},${Math.round(metrics.displayHeight)}`}
      data-gt-count={groundTruth.length}
      data-ai-count={detections.length}
      data-selected-gt={selectedGroundTruthId ?? ''}
      aria-label="示例制作画布"
      role="group"
    >
      {size.width > 0 && size.height > 0 && (
        <Stage
          ref={stageRef}
          width={size.width}
          height={size.height}
          onMouseDown={handleStageMouseDown}
          onMouseMove={handleStageMouseMove}
          onMouseUp={handleStageMouseUp}
          onMouseLeave={handleStageMouseLeave}
        >
          <Layer>
            <Rect
              name="canvas-background"
              width={size.width}
              height={size.height}
              fill={CANVAS_COLORS.surface2}
            />
            {image && (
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
              onSelect={() => onSelectGroundTruth(null)}
              interactive={false}
            />

            {detections.map((detection) => {
              const rect = screenRect(detection.box, metrics)
              const color = judgementColor(comparison, detection.id)
              const text = `AI ${detection.label_zh} ${Math.round(
                detection.confidence * 100,
              )}%${judgementSuffix(comparison, detection.id)}`
              const width = labelWidthFor(text, metrics)
              const position = labelPosition(
                rect,
                width,
                metrics,
                'inside-bottom',
              )
              return (
                <Group key={`ai-${detection.id}`} listening={false}>
                  <Rect
                    x={rect.left}
                    y={rect.top}
                    width={rect.width}
                    height={rect.height}
                    stroke={color}
                    strokeWidth={2}
                    dash={[7, 4]}
                    fillEnabled={false}
                  />
                  <Rect
                    x={position.left}
                    y={position.top}
                    width={width}
                    height={LABEL_HEIGHT}
                    fill={color}
                    cornerRadius={LABEL_HEIGHT / 2}
                  />
                  <Text
                    x={position.left + LABEL_PADDING / 2}
                    y={position.top}
                    width={Math.max(0, width - LABEL_PADDING)}
                    height={LABEL_HEIGHT}
                    text={text}
                    fill={CANVAS_COLORS.surface}
                    fontFamily='"PingFang SC", "Microsoft YaHei", "Noto Sans SC", system-ui, sans-serif'
                    fontSize={LABEL_FONT_SIZE}
                    fontStyle="600"
                    align="center"
                    verticalAlign="middle"
                    wrap="none"
                  />
                </Group>
              )
            })}

            {groundTruth.map((item) => {
              const rect = screenRect(item.box, metrics)
              const selected = item.id === selectedGroundTruthId
              const state = groundTruthState(comparison, item.id)
              const text = `标准 ${item.label_zh}${state.suffix}`
              const width = labelWidthFor(text, metrics)
              const position = labelPosition(rect, width, metrics, 'below')
              return (
                <Group key={`gt-${item.id}`}>
                  <Rect
                    name={`gt-hit-${item.id}`}
                    x={rect.left}
                    y={rect.top}
                    width={Math.max(1, rect.width)}
                    height={Math.max(1, rect.height)}
                    stroke={selected ? CANVAS_COLORS.brandInk : state.color}
                    strokeWidth={selected ? 3 : 2}
                    dash={selected ? undefined : [6, 4]}
                    fill={CANVAS_COLORS.boxHitFill}
                    onClick={(event) => {
                      event.cancelBubble = true
                      onSelectGroundTruth(item.id)
                      setEditingPolygon(null)
                    }}
                    onTap={(event) => {
                      event.cancelBubble = true
                      onSelectGroundTruth(item.id)
                      setEditingPolygon(null)
                    }}
                  />
                  <Rect
                    x={position.left}
                    y={position.top}
                    width={width}
                    height={LABEL_HEIGHT}
                    fill={selected ? CANVAS_COLORS.brandInk : state.color}
                    cornerRadius={LABEL_HEIGHT / 2}
                    listening={false}
                  />
                  <Text
                    x={position.left + LABEL_PADDING / 2}
                    y={position.top}
                    width={Math.max(0, width - LABEL_PADDING)}
                    height={LABEL_HEIGHT}
                    text={text}
                    fill={CANVAS_COLORS.surface}
                    fontFamily='"PingFang SC", "Microsoft YaHei", "Noto Sans SC", system-ui, sans-serif'
                    fontSize={LABEL_FONT_SIZE}
                    fontStyle="600"
                    align="center"
                    verticalAlign="middle"
                    wrap="none"
                    listening={false}
                  />
                </Group>
              )
            })}

            {draftRect ? (
              <Rect
                x={draftRect.left}
                y={draftRect.top}
                width={Math.max(1, draftRect.width)}
                height={Math.max(1, draftRect.height)}
                stroke={CANVAS_COLORS.brandInk}
                strokeWidth={2}
                dash={[4, 3]}
                fill={CANVAS_COLORS.boxDraftFill}
                listening={false}
              />
            ) : null}

            <BlindPathHandles metrics={metrics} onBlocked={onBlocked} />
          </Layer>

          {selectedGroundTruth && !isDrawing ? (
            <Layer>
              <Group
                x={metrics.offsetX}
                y={metrics.offsetY}
                scaleX={metrics.scale}
                scaleY={metrics.scale}
              >
                {BOX_HANDLES.map((handle) => {
                  const point = handlePoint(selectedGroundTruth.box, handle)
                  return (
                    <Circle
                      key={`${selectedGroundTruth.id}-${handle}`}
                      name={`gt-handle-${selectedGroundTruth.id}-${handle}`}
                      x={point.x}
                      y={point.y}
                      radius={5 / metrics.scale}
                      stroke={CANVAS_COLORS.brandInk}
                      strokeWidth={2 / metrics.scale}
                      fill={CANVAS_COLORS.surface}
                      hitStrokeWidth={10 / metrics.scale}
                      draggable
                      onDragStart={(event) => {
                        lastValidBox.current = selectedGroundTruth.box
                        event.target
                          .getStage()
                          ?.container()
                          .style.setProperty('cursor', 'grabbing')
                      }}
                      onDragMove={(event) => {
                        const base =
                          lastValidBox.current ?? selectedGroundTruth.box
                        const pointNow = clampPoint(
                          { x: event.target.x(), y: event.target.y() },
                          imageWidth,
                          imageHeight,
                        )
                        const next = resizeBox(
                          base,
                          handle,
                          pointNow,
                          imageWidth,
                          imageHeight,
                        )
                        lastValidBox.current = next
                        onResizeGroundTruth(selectedGroundTruth.id, next)
                        const snapped = handlePoint(next, handle)
                        event.target.position(snapped)
                      }}
                      onDragEnd={(event) => {
                        lastValidBox.current = null
                        event.target
                          .getStage()
                          ?.container()
                          .style.setProperty('cursor', 'default')
                      }}
                      onMouseEnter={(event) => {
                        event.target.getStage()
                          ?.container()
                          .style.setProperty('cursor', 'grab')
                      }}
                      onMouseLeave={(event) => {
                        event.target.getStage()
                          ?.container()
                          .style.setProperty('cursor', 'default')
                      }}
                      onClick={(event) => {
                        event.cancelBubble = true
                      }}
                      onTap={(event) => {
                        event.cancelBubble = true
                      }}
                    />
                  )
                })}
              </Group>
            </Layer>
          ) : null}
        </Stage>
      )}

      {!isDrawing ? (
        <div className="pointer-events-none absolute left-3 top-3 z-10 flex max-w-[calc(100%-1.5rem)] items-center gap-2 rounded-pill bg-surface/95 px-3 py-1.5 text-sm text-secondary shadow-card">
          <MousePointer2 className="size-3.5 shrink-0 text-brand-ink" aria-hidden="true" />
          空白处按住拖动 = 新画标准框；点标准框可拖四角或四边
        </div>
      ) : null}

      {isDrawing ? (
        <div
          className="absolute inset-0 z-10 cursor-crosshair"
          data-testid="author-draw-click-layer"
          onClick={handleContainerClick}
          onMouseMove={handleOverlayMouseMove}
          onMouseLeave={() => setPointer(null)}
          aria-hidden="true"
        />
      ) : null}

      {isDrawing ? (
        <div
          className="pointer-events-none absolute left-1/2 top-3 z-20 flex -translate-x-1/2 items-center gap-2 rounded-pill border border-brand/40 bg-brand-soft/95 px-3 py-2 text-sm font-medium text-brand-ink shadow-card"
          data-testid="author-draw-hint"
        >
          <Pencil className="size-4" aria-hidden="true" />
          单击添加盲道顶点，点击起点或双击完成，Esc 取消
        </div>
      ) : null}

      {isDrawing && draftPoints.length === 0 ? (
        <span className="sr-only" aria-live="polite">
          正在绘制盲道
        </span>
      ) : null}
      {selectedPolygon ? (
        <span className="sr-only" aria-live="polite">
          已选中盲道区域，共 {selectedPolygon.points.length} 个顶点
        </span>
      ) : null}
    </div>
  )
}
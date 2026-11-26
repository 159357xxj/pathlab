// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-26，R6A；修改：R6A-fix1 2026-11-26
import { ImageOff, LoaderCircle } from 'lucide-react'
import {
  useEffect,
  useRef,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react'

import { CANVAS_COLORS, STATUS_CANVAS_COLORS } from '../../config/canvas'
import { DEFAULT_DISPLAY_THRESHOLD } from '../../config/detection'
import type { Point } from '../../lib/geometry'
import { cn } from '../../lib/cn'
import { OCCUPANCY_LABELS } from '../../lib/status'
import type { DetectionTarget, TrackPolygon } from '../../store/caseStore'
import { measureCanvasText } from '../canvas/canvasGeometry'
import { useCanvasImage } from '../canvas/useCanvasImage'
import { useElementSize } from '../canvas/useElementSize'

export type LearnStageMode = 'candidate' | 'threshold' | 'occupancy'

interface DraggingVertex {
  polygonId: string
  index: number
}

export interface LearnStageProps {
  imageUrl: string | null
  imageWidth: number
  imageHeight: number
  imageAlt: string
  polygons: readonly TrackPolygon[]
  detections: readonly DetectionTarget[]
  mode: LearnStageMode
  threshold?: number
  selectedId?: string | null
  showPolygon?: boolean
  showGroundPoints?: boolean
  onSelectBox?: (id: string) => void
  /** 返回 false 表示这次移动不合法，画布不更新。 */
  onVertexMove?: (polygonId: string, index: number, point: Point) => boolean
  className?: string
  testId?: string
  /** 来源标签和计数放在画布外的顶栏，避免压住边角检测框。 */
  header?: ReactNode
  overlay?: ReactNode
}

const LABEL_FONT_PX = 14
const LABEL_HEIGHT_PX = 24
const LABEL_PADDING_PX = 8
const LABEL_GAP_PX = 4

function labelWidthInPixels(text: string): number {
  return Math.min(320, Math.max(72, measureCanvasText(text) + LABEL_PADDING_PX * 2))
}

function toImagePoint(
  clientX: number,
  clientY: number,
  svg: SVGSVGElement,
  width: number,
  height: number,
): Point {
  const point = svg.createSVGPoint()
  point.x = clientX
  point.y = clientY
  const matrix = svg.getScreenCTM()
  if (!matrix) {
    return { x: 0, y: 0 }
  }
  const transformed = point.matrixTransform(matrix.inverse())
  return {
    x: Math.min(Math.max(transformed.x, 0), width),
    y: Math.min(Math.max(transformed.y, 0), height),
  }
}

/** 教学页共用的图片、盲道、检测框 SVG 画布。 */
export function LearnStage({
  imageUrl,
  imageWidth,
  imageHeight,
  imageAlt,
  polygons,
  detections,
  mode,
  threshold = DEFAULT_DISPLAY_THRESHOLD,
  selectedId = null,
  showPolygon = true,
  showGroundPoints = false,
  onSelectBox,
  onVertexMove,
  className,
  testId = 'learn-stage',
  header,
  overlay,
}: LearnStageProps) {
  const { image, failed } = useCanvasImage(imageUrl)
  const { ref: canvasRef, size } = useElementSize<HTMLDivElement>()
  const svgRef = useRef<SVGSVGElement>(null)
  const draggingRef = useRef<DraggingVertex | null>(null)
  const onVertexMoveRef = useRef(onVertexMove)
  const displayScale =
    size.width > 0 && size.height > 0 && imageWidth > 0 && imageHeight > 0
      ? Math.min(size.width / imageWidth, size.height / imageHeight)
      : 1
  const labelHeight = LABEL_HEIGHT_PX / displayScale
  const labelFontSize = LABEL_FONT_PX / displayScale
  const labelPadding = LABEL_PADDING_PX / displayScale
  const labelGap = LABEL_GAP_PX / displayScale
  const pointRadius = 3 / displayScale
  const handleRadius = 7 / displayScale
  const handleHitRadius = 14 / displayScale

  useEffect(() => {
    onVertexMoveRef.current = onVertexMove
  }, [onVertexMove])

  // 拖动监听挂在 window 上：鼠标移出小圆点甚至移出画布时，顶点仍能继续跟随，
  // 不必依赖 Konva/SVG 的指针捕获实现。
  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      const current = draggingRef.current
      const svg = svgRef.current
      const move = onVertexMoveRef.current
      if (!current || !svg || !move) {
        return
      }
      event.preventDefault()
      move(
        current.polygonId,
        current.index,
        toImagePoint(event.clientX, event.clientY, svg, imageWidth, imageHeight),
      )
    }
    const finish = () => {
      draggingRef.current = null
    }
    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', finish)
    window.addEventListener('pointercancel', finish)
    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('pointercancel', finish)
    }
  }, [imageHeight, imageWidth])

  const moveWithKeyboard = (
    event: ReactKeyboardEvent<SVGCircleElement>,
    polygonId: string,
    index: number,
    current: Point,
  ) => {
    const step = event.shiftKey ? 24 : 8
    const offsets: Record<string, Point> = {
      ArrowLeft: { x: -step, y: 0 },
      ArrowRight: { x: step, y: 0 },
      ArrowUp: { x: 0, y: -step },
      ArrowDown: { x: 0, y: step },
    }
    const offset = offsets[event.key]
    if (!offset || !onVertexMove) {
      return
    }
    event.preventDefault()
    onVertexMove(polygonId, index, {
      x: Math.min(Math.max(current.x + offset.x, 0), imageWidth),
      y: Math.min(Math.max(current.y + offset.y, 0), imageHeight),
    })
  }

  const polygonPoints = (polygon: TrackPolygon) =>
    polygon.points.map((point) => `${point.x},${point.y}`).join(' ')

  return (
    <div
      className={cn(
        'relative isolate flex flex-col overflow-hidden rounded-card border border-line bg-panel',
        className,
      )}
      data-testid={testId}
      data-image-ready={image ? 'true' : 'false'}
      data-stage-mode={mode}
      data-visible-boxes={detections.length}
    >
      {header ? (
        <div
          data-testid={`${testId}-header`}
          className="relative z-10 flex shrink-0 flex-wrap items-center gap-2 border-b border-line bg-surface px-3 py-2"
        >
          {header}
        </div>
      ) : null}

      <div className="relative min-h-0 flex-1">
        {imageUrl ? (
          <div className="absolute inset-0 flex items-center justify-center p-2 sm:p-3">
          <div className="relative h-full w-full" ref={canvasRef}>
            <img
              src={imageUrl}
              alt={imageAlt}
              className="absolute inset-0 size-full object-contain"
              draggable={false}
            />
            <svg
              ref={svgRef}
              viewBox={`0 0 ${imageWidth} ${imageHeight}`}
              preserveAspectRatio="xMidYMid meet"
              className="absolute inset-0 size-full touch-none select-none"
              role="group"
              aria-label="图片上的盲道和检测框"
            >
              {showPolygon &&
                polygons.map((polygon) => (
                  <polygon
                    key={`learn-polygon-${polygon.id}`}
                    points={polygonPoints(polygon)}
                    fill={CANVAS_COLORS.polygonFill}
                    stroke={CANVAS_COLORS.brand}
                    strokeWidth={2.5}
                    vectorEffect="non-scaling-stroke"
                    data-testid={`learn-polygon-${polygon.id}`}
                  />
                ))}

              {detections.map((target) => {
                const [x1, y1, x2, y2] = target.box
                const left = Math.min(x1, x2)
                const top = Math.min(y1, y2)
                const width = Math.abs(x2 - x1)
                const height = Math.abs(y2 - y1)
                const low = target.confidence < threshold
                const faded = mode === 'threshold' && low
                const candidateLow = mode === 'candidate' && low
                const statusColor = STATUS_CANVAS_COLORS[target.status]
                const stroke =
                  mode === 'occupancy'
                    ? statusColor
                    : candidateLow || (mode === 'threshold' && low)
                      ? CANVAS_COLORS.undetermined
                      : CANVAS_COLORS.info
                const labelText =
                  mode === 'occupancy'
                    ? `${target.label_zh} ${Math.round(target.confidence * 100)}% · ${OCCUPANCY_LABELS[target.status]}`
                    : `${target.label_zh} ${Math.round(target.confidence * 100)}%`
                const widthOfLabel = labelWidthInPixels(labelText) / displayScale
                const labelX = Math.min(
                  Math.max(left, labelGap),
                  Math.max(labelGap, imageWidth - widthOfLabel - labelGap),
                )
                const labelY =
                  top - labelHeight - labelGap >= labelGap
                    ? top - labelHeight - labelGap
                    : top + labelGap
                const clickable = mode === 'candidate' && Boolean(onSelectBox)
                const selected = target.id === selectedId

                return (
                  <g
                    key={`learn-box-${target.id}`}
                    opacity={faded ? 0.18 : 1}
                    data-testid={`learn-box-${target.id}`}
                    data-confidence={target.confidence}
                    data-low-confidence={low ? 'true' : 'false'}
                    data-selected={selected ? 'true' : 'false'}
                    role={clickable ? 'button' : undefined}
                    tabIndex={clickable ? 0 : undefined}
                    aria-label={
                      clickable
                        ? `查看${target.label_zh}的框信息，置信度 ${Math.round(target.confidence * 100)}%`
                        : undefined
                    }
                    onClick={
                      clickable
                        ? (event) => {
                            event.stopPropagation()
                            onSelectBox?.(target.id)
                          }
                        : undefined
                    }
                    onKeyDown={
                      clickable
                        ? (event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault()
                              onSelectBox?.(target.id)
                            }
                          }
                        : undefined
                    }
                    className={clickable ? 'cursor-pointer' : undefined}
                  >
                    <rect
                      x={left}
                      y={top}
                      width={width}
                      height={height}
                      fill={CANVAS_COLORS.boxHitFill}
                      stroke={stroke}
                      strokeWidth={selected ? 4 : 2.5}
                      strokeDasharray={candidateLow ? '12 9' : undefined}
                      vectorEffect="non-scaling-stroke"
                    />
                    {!faded && (
                      <g pointerEvents="none">
                        <rect
                          x={labelX}
                          y={labelY}
                          width={widthOfLabel}
                          height={labelHeight}
                          rx={labelHeight / 2}
                          fill={candidateLow ? CANVAS_COLORS.undetermined : stroke}
                        />
                        <text
                          x={labelX + labelPadding}
                          y={labelY + labelHeight / 2}
                          fill={CANVAS_COLORS.surface}
                          fontFamily='"PingFang SC", "Microsoft YaHei", "Noto Sans SC", system-ui, sans-serif'
                          fontSize={labelFontSize}
                          fontWeight="600"
                          dominantBaseline="middle"
                        >
                          {labelText}
                        </text>
                      </g>
                    )}
                  </g>
                )
              })}

              {showGroundPoints &&
                detections.map((target) => (
                  <g key={`ground-${target.id}`} pointerEvents="none">
                    <circle
                      cx={target.ground_point[0]}
                      cy={target.ground_point[1]}
                      r={pointRadius}
                      fill={STATUS_CANVAS_COLORS[target.status]}
                      stroke={CANVAS_COLORS.surface}
                      strokeWidth={3}
                      vectorEffect="non-scaling-stroke"
                      data-testid={`ground-point-${target.id}`}
                    />
                  </g>
                ))}

              {onVertexMove &&
                polygons.flatMap((polygon) =>
                  polygon.points.map((point, index) => (
                    <g key={`handle-${polygon.id}-${index}`}>
                      <circle
                        cx={point.x}
                        cy={point.y}
                        r={handleHitRadius}
                        fill="transparent"
                        tabIndex={0}
                        role="button"
                        aria-label={`拖动盲道顶点 ${index + 1}`}
                        data-testid={`polygon-vertex-${polygon.id}-${index}`}
                        data-x={point.x}
                        data-y={point.y}
                        className="cursor-grab"
                        onPointerDown={(event) => {
                          event.preventDefault()
                          event.stopPropagation()
                          draggingRef.current = {
                            polygonId: polygon.id,
                            index,
                          }
                        }}
                        onKeyDown={(event) =>
                          moveWithKeyboard(event, polygon.id, index, point)
                        }
                      />
                      <circle
                        cx={point.x}
                        cy={point.y}
                        r={handleRadius}
                        fill={CANVAS_COLORS.surface}
                        stroke={CANVAS_COLORS.brand}
                        strokeWidth={4}
                        vectorEffect="non-scaling-stroke"
                        pointerEvents="none"
                      />
                    </g>
                  )),
                )}
            </svg>
          </div>
        </div>
      ) : (
        <div className="flex h-full min-h-[240px] items-center justify-center text-sm text-secondary">
          {failed ? '图片加载失败，请重新选择示例或上传图片。' : '正在载入图片…'}
        </div>
      )}

      {!image && imageUrl && !failed ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-panel/65">
          <span className="inline-flex items-center gap-2 rounded-pill bg-surface px-4 py-2 text-sm text-secondary shadow-card">
            <LoaderCircle className="size-4 animate-spin text-brand-ink" aria-hidden="true" />
            正在载入图片…
          </span>
        </div>
      ) : null}
      {failed ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-panel/85">
          <span className="inline-flex items-center gap-2 rounded-pill bg-surface px-4 py-2 text-sm text-secondary shadow-card">
            <ImageOff className="size-4" aria-hidden="true" />
            图片加载失败
          </span>
        </div>
      ) : null}

      {overlay}
      </div>
    </div>
  )
}
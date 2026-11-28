// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-26，R6B；修改：R6B-fix1 2026-11-28
import { Check, MousePointerClick, RotateCcw } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import type {
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
} from 'react'

import { IOU_BOARD_COLORS } from '../../config/canvas'
import { IOU_MATCH_THRESHOLD } from '../../config/detection'
import type { LessonContent } from '../../content/lessonSchema'
import { cn } from '../../lib/cn'
import { iou, type Box, type Point } from '../../lib/geometry'
import {
  IOU_BOARD_HEIGHT,
  IOU_BOARD_WIDTH,
  IOU_FIXED_BOX,
  IOU_INITIAL_BOX,
  IOU_MIN_BOX_SIZE,
  boxCorners,
  boxIntersection,
  clampBoxToBoard,
  closedPath,
  intersectionArea,
  moveBoxBy,
  offsetClosedLoop,
  resizeBox,
  unionArea,
  unionOutline,
  type BoxCorner,
} from '../../lib/iouBoard'
import { Button, DemoTag } from '../ui'
import { IouEstimateChallenge } from './IouEstimateChallenge'

type DragMode = 'move' | BoxCorner

interface IouBoardProps {
  copy: LessonContent['sections']['iou']
}

export function IouBoard({ copy }: IouBoardProps) {
  const [boxB, setBoxB] = useState<Box>(IOU_INITIAL_BOX)
  const [dragging, setDragging] = useState(false)
  const [achieved, setAchieved] = useState(false)
  const svgRef = useRef<SVGSVGElement>(null)
  const dragRef = useRef<{ mode: DragMode; start: Point; startBox: Box } | null>(null)
  const boardHintId = useId()

  const interBox = boxIntersection(IOU_FIXED_BOX, boxB)
  const interArea = intersectionArea(IOU_FIXED_BOX, boxB)
  const union = unionArea(IOU_FIXED_BOX, boxB)
  const iouValue = iou(IOU_FIXED_BOX, boxB)
  const outlines = unionOutline(IOU_FIXED_BOX, boxB)
  const corners = boxCorners(boxB)
  const passed = iouValue >= IOU_MATCH_THRESHOLD

  /** 所有改动蓝框的入口都走这里，顺手记下“挑战一已达成”，避免用 effect 追状态。 */
  const applyBox = (next: Box) => {
    setBoxB(next)
    if (iou(IOU_FIXED_BOX, next) >= IOU_MATCH_THRESHOLD) {
      setAchieved(true)
    }
  }

  const toBoardPoint = (event: ReactPointerEvent): Point => {
    const rect = svgRef.current?.getBoundingClientRect()
    if (!rect || rect.width === 0 || rect.height === 0) {
      return { x: 0, y: 0 }
    }
    return {
      x: ((event.clientX - rect.left) / rect.width) * IOU_BOARD_WIDTH,
      y: ((event.clientY - rect.top) / rect.height) * IOU_BOARD_HEIGHT,
    }
  }

  const startDrag = (event: ReactPointerEvent) => {
    const target = event.target as Element
    const corner = target.getAttribute('data-iou-corner')
    const box = target.getAttribute('data-iou-box')
    const mode: DragMode | null = corner
      ? (corner as BoxCorner)
      : box === 'b'
        ? 'move'
        : null
    if (!mode) {
      return
    }
    event.preventDefault()
    svgRef.current?.setPointerCapture(event.pointerId)
    dragRef.current = { mode, start: toBoardPoint(event), startBox: boxB }
    setDragging(true)
  }

  const onDrag = (event: ReactPointerEvent) => {
    const drag = dragRef.current
    if (!drag) {
      return
    }
    const point = toBoardPoint(event)
    if (drag.mode === 'move') {
      applyBox(
        moveBoxBy(
          drag.startBox,
          point.x - drag.start.x,
          point.y - drag.start.y,
          IOU_BOARD_WIDTH,
          IOU_BOARD_HEIGHT,
        ),
      )
      return
    }
    applyBox(
      resizeBox(
        drag.startBox,
        drag.mode,
        point,
        IOU_BOARD_WIDTH,
        IOU_BOARD_HEIGHT,
        IOU_MIN_BOX_SIZE,
      ),
    )
  }

  const endDrag = (event: ReactPointerEvent) => {
    if (!dragRef.current) {
      return
    }
    dragRef.current = null
    setDragging(false)
    if (svgRef.current?.hasPointerCapture(event.pointerId)) {
      svgRef.current.releasePointerCapture(event.pointerId)
    }
  }

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 10 : 2
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }
    const delta = moves[event.key]
    if (!delta) {
      return
    }
    event.preventDefault()
    applyBox(
      moveBoxBy(boxB, delta[0], delta[1], IOU_BOARD_WIDTH, IOU_BOARD_HEIGHT),
    )
  }

  const reset = () => {
    setBoxB(clampBoxToBoard(IOU_INITIAL_BOX, IOU_BOARD_WIDTH, IOU_BOARD_HEIGHT))
    setAchieved(false)
  }

  return (
    <div data-testid="iou-board-section">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(280px,0.85fr)]">
        <div className="rounded-card border border-line bg-surface p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold text-primary">{copy.boardTitle}</h3>
              <p className="mt-1 text-sm leading-relaxed text-secondary">
                {copy.boardCaption}
              </p>
            </div>
            <Button
              variant="secondary"
              onClick={reset}
              data-testid="iou-reset"
              className="shrink-0"
            >
              <RotateCcw className="size-4" aria-hidden="true" />
              {copy.reset}
            </Button>
          </div>

          <p
            id={boardHintId}
            className="mt-2 text-sm leading-relaxed text-secondary"
          >
            <MousePointerClick
              className="mr-1 inline size-4 shrink-0 text-brand-ink"
              aria-hidden="true"
            />
            {copy.dragHint}
            <span className="mt-0.5 block text-muted">{copy.keyboardHint}</span>
          </p>

          <div className="relative mt-3 overflow-hidden rounded-card border border-line bg-panel p-3 pt-12">
            <DemoTag
              text={copy.schematicTag}
              className="absolute left-3 top-3 z-10"
            />
            <div
              tabIndex={0}
              role="group"
              aria-label={`${copy.boardTitle}。${copy.dragHint}${copy.keyboardHint}`}
              aria-describedby={boardHintId}
              onKeyDown={onKeyDown}
              data-testid="iou-board"
              className={cn(
                'mx-auto w-full max-w-[640px] rounded-control outline-none',
                'focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2',
                dragging ? 'cursor-grabbing' : 'cursor-grab',
              )}
              style={{ aspectRatio: `${IOU_BOARD_WIDTH} / ${IOU_BOARD_HEIGHT}` }}
            >
              <svg
                ref={svgRef}
                viewBox={`0 0 ${IOU_BOARD_WIDTH} ${IOU_BOARD_HEIGHT}`}
                className="size-full select-none"
                style={{ touchAction: 'none' }}
                onPointerDown={startDrag}
                onPointerMove={onDrag}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                role="img"
                aria-label={`IoU 画板：现在 IoU 是 ${iouValue.toFixed(2)}`}
              >
                <rect
                  width={IOU_BOARD_WIDTH}
                  height={IOU_BOARD_HEIGHT}
                  fill={IOU_BOARD_COLORS.boardBackground}
                  rx="10"
                />

                {interBox ? (
                  <rect
                    data-testid="iou-intersection"
                    x={interBox[0]}
                    y={interBox[1]}
                    width={interBox[2] - interBox[0]}
                    height={interBox[3] - interBox[1]}
                    fill={IOU_BOARD_COLORS.intersectionFill}
                    stroke={IOU_BOARD_COLORS.intersectionStroke}
                    strokeWidth="1"
                  />
                ) : null}

                <rect
                  x={IOU_FIXED_BOX[0]}
                  y={IOU_FIXED_BOX[1]}
                  width={IOU_FIXED_BOX[2] - IOU_FIXED_BOX[0]}
                  height={IOU_FIXED_BOX[3] - IOU_FIXED_BOX[1]}
                  fill="none"
                  stroke={IOU_BOARD_COLORS.boxA}
                  strokeWidth="3"
                />
                <text
                  x={IOU_FIXED_BOX[0] + 6}
                  y={IOU_FIXED_BOX[1] + 20}
                  fill={IOU_BOARD_COLORS.boxALabel}
                  fontSize="15"
                  fontWeight="600"
                >
                  {copy.boxALabel}
                </text>

                <rect
                  data-testid="iou-box-b"
                  data-iou-box="b"
                  x={boxB[0]}
                  y={boxB[1]}
                  width={boxB[2] - boxB[0]}
                  height={boxB[3] - boxB[1]}
                  fill={IOU_BOARD_COLORS.boxBFill}
                  stroke={IOU_BOARD_COLORS.boxB}
                  strokeWidth="3"
                  style={{ cursor: 'move' }}
                />
                <text
                  x={boxB[0] + 6}
                  y={boxB[3] - 8}
                  fill={IOU_BOARD_COLORS.boxB}
                  fontSize="15"
                  fontWeight="600"
                  style={{ pointerEvents: 'none' }}
                >
                  {copy.boxBLabel}
                </text>

                {/*
                  并集：先给并集区域铺一层浅灰，再把轮廓往外让 4 个画板单位画成灰虚线。
                  如果直接画在原边界上，灰线会和黄框、蓝框的实线完全重合，看不出轮廓。
                */}
                {outlines.map((loop, index) => (
                  <path
                    key={`union-fill-${index}`}
                    d={closedPath(loop)}
                    fill={IOU_BOARD_COLORS.unionFill}
                    stroke="none"
                    style={{ pointerEvents: 'none' }}
                    aria-hidden="true"
                  />
                ))}
                {outlines.map((loop, index) => (
                  <path
                    key={`union-${index}`}
                    data-testid="iou-union-outline"
                    d={closedPath(offsetClosedLoop(loop, 4))}
                    fill="none"
                    stroke={IOU_BOARD_COLORS.union}
                    strokeWidth="2"
                    strokeDasharray="7 5"
                    strokeLinejoin="round"
                    style={{ pointerEvents: 'none' }}
                  />
                ))}

                {(Object.keys(corners) as BoxCorner[]).map((corner) => (
                  <circle
                    key={corner}
                    data-testid={`iou-handle-${corner}`}
                    data-iou-corner={corner}
                    cx={corners[corner].x}
                    cy={corners[corner].y}
                    r="8"
                    fill={IOU_BOARD_COLORS.handle}
                    stroke={IOU_BOARD_COLORS.boxB}
                    strokeWidth="2.5"
                    style={{
                      cursor:
                        corner === 'nw' || corner === 'se'
                          ? 'nwse-resize'
                          : 'nesw-resize',
                    }}
                  />
                ))}
              </svg>
            </div>

            <p
              className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-secondary"
              data-testid="iou-board-legend"
            >
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-pill bg-brand" aria-hidden="true" />
                {copy.boxALabel}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-pill bg-info" aria-hidden="true" />
                {copy.boxBLabel}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-pill bg-review" aria-hidden="true" />
                {copy.intersectionLabel}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-4 border-t-2 border-dashed border-secondary"
                  aria-hidden="true"
                />
                {copy.unionLabel}
              </span>
            </p>
          </div>
        </div>

        <div
          className="rounded-card border border-line bg-surface p-5"
          data-testid="iou-metrics"
        >
          <p className="text-sm font-medium text-secondary">{copy.iouLabel}</p>
          <p
            className="text-4xl font-bold tabular-nums text-primary"
            data-testid="iou-value"
          >
            {iouValue.toFixed(2)}
          </p>
          <p className="mt-1 text-sm font-medium text-brand-ink">{copy.formula}</p>

          <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
            <div className="rounded-control border border-line bg-panel/70 px-3 py-2">
              <dt className="text-secondary">{copy.intersectionArea}</dt>
              <dd
                className="mt-0.5 text-xl font-bold tabular-nums text-primary"
                data-testid="iou-intersection-area"
              >
                {Math.round(interArea)}
              </dd>
            </div>
            <div className="rounded-control border border-line bg-panel/70 px-3 py-2">
              <dt className="text-secondary">{copy.unionArea}</dt>
              <dd
                className="mt-0.5 text-xl font-bold tabular-nums text-primary"
                data-testid="iou-union-area"
              >
                {Math.round(union)}
              </dd>
            </div>
          </dl>
          <p className="mt-2 text-sm leading-relaxed text-muted">{copy.areaNote}</p>

          <div className="mt-4">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-sm font-semibold text-primary">{copy.barTitle}</p>
              <span className="text-sm tabular-nums text-secondary">
                {iouValue.toFixed(2)}
              </span>
            </div>
            <div
              className="relative mt-2 h-3 overflow-hidden rounded-pill bg-panel"
              data-testid="iou-bar"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={1}
              aria-valuenow={Number(iouValue.toFixed(2))}
              aria-label={copy.barTitle}
            >
              <div
                className="h-full rounded-pill bg-brand transition-[width] duration-150"
                style={{ width: `${Math.min(100, Math.max(0, iouValue * 100))}%` }}
              />
              <span
                data-testid="iou-bar-mid"
                className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-primary/70"
                aria-hidden="true"
              />
            </div>
            <div className="mt-1 flex justify-between text-sm text-muted">
              <span>0</span>
              <span className="text-center text-brand-ink">{copy.barMidLabel}</span>
              <span>1</span>
            </div>
          </div>

          <div
            className={cn(
              'mt-4 rounded-control border px-3 py-2 transition-colors duration-150',
              achieved && passed
                ? 'border-clear/30 bg-clear-soft'
                : 'border-line bg-panel/70',
            )}
            data-testid="iou-challenge1"
            data-achieved={achieved ? 'true' : 'false'}
            data-passed={passed ? 'true' : 'false'}
          >
            <p className="text-sm font-semibold text-primary">
              {copy.challenge1Title}
            </p>
            {achieved && passed ? (
              <p
                role="status"
                data-testid="iou-challenge1-done"
                className="mt-1 flex items-start gap-2 text-sm leading-relaxed text-clear-ink"
              >
                <Check className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {copy.challenge1Done}
              </p>
            ) : (
              <p className="mt-1 text-sm leading-relaxed text-secondary">
                {copy.challenge1Hint}
                <span className="mt-0.5 block text-muted">
                  {copy.challenge1Pending}
                </span>
              </p>
            )}
          </div>
        </div>
      </div>

      <IouEstimateChallenge copy={copy} />
    </div>
  )
}
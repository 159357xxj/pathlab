// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R3A
import type { KonvaEventObject } from 'konva/lib/Node'
import { useRef } from 'react'
import { Circle, Group, Line } from 'react-konva'

import { CANVAS_COLORS } from '../../config/canvas'
import { clampPoint, type Point } from '../../lib/geometry'
import { useCaseStore } from '../../store/caseStore'
import type { CanvasMetrics } from './canvasGeometry'

interface BlindPathLayerProps {
  metrics: CanvasMetrics
  pointer: Point | null
  onBlocked: (message: string) => void
  onFinish: () => void
}

function flatten(points: readonly Point[]): number[] {
  return points.flatMap((point) => [point.x, point.y])
}

export function BlindPathLayer({ metrics, pointer, onBlocked, onFinish }: BlindPathLayerProps) {
  const polygons = useCaseStore((state) => state.polygons)
  const draftPoints = useCaseStore((state) => state.draftPoints)
  const isDrawing = useCaseStore((state) => state.isDrawing)
  const editingPolygonId = useCaseStore((state) => state.editingPolygonId)
  const imageWidth = useCaseStore((state) => state.imageWidth)
  const imageHeight = useCaseStore((state) => state.imageHeight)
  const showBlindPath = useCaseStore((state) => state.layers.blindPath)
  const setEditingPolygon = useCaseStore((state) => state.setEditingPolygon)
  const moveVertex = useCaseStore((state) => state.moveVertex)

  const lastValid = useRef<Point | null>(null)
  const warnedDuringDrag = useRef(false)

  if (!showBlindPath) {
    return null
  }

  const vertexRadius = 5 / metrics.scale
  const draftRadius = 5 / metrics.scale
  const strokeWidth = 2 / metrics.scale

  const blockWithMessage = (message: string) => {
    if (warnedDuringDrag.current) {
      return
    }
    warnedDuringDrag.current = true
    onBlocked(message)
  }

  const handleDragStart = (event: KonvaEventObject<DragEvent>) => {
    lastValid.current = { x: event.target.x(), y: event.target.y() }
    warnedDuringDrag.current = false
    event.target.getStage()?.container().style.setProperty('cursor', 'grabbing')
  }

  const handleDragMove = (
    event: KonvaEventObject<DragEvent>,
    polygonId: string,
    vertexIndex: number,
  ) => {
    const candidate = clampPoint(
      { x: event.target.x(), y: event.target.y() },
      imageWidth,
      imageHeight,
    )
    event.target.position(candidate)
    const result = moveVertex(polygonId, vertexIndex, candidate)
    if (result === 'ok') {
      lastValid.current = candidate
      return
    }
    if (lastValid.current) {
      event.target.position(lastValid.current)
    }
    if (result === 'crossing') {
      blockWithMessage('盲道区域的边线不能交叉')
    } else if (result === 'zero-area') {
      blockWithMessage('盲道区域的面积为 0，请调整顶点')
    }
  }

  const draftLinePoints =
    isDrawing && draftPoints.length > 0 && pointer
      ? flatten([...draftPoints, pointer])
      : flatten(draftPoints)

  return (
    <Group
      x={metrics.offsetX}
      y={metrics.offsetY}
      scaleX={metrics.scale}
      scaleY={metrics.scale}
    >
      {polygons.map((polygon) => {
        const selected = polygon.id === editingPolygonId
        return (
          <Line
            key={polygon.id}
            points={flatten(polygon.points)}
            closed
            fill={selected ? CANVAS_COLORS.polygonFillSelected : CANVAS_COLORS.polygonFill}
            stroke={CANVAS_COLORS.brand}
            strokeWidth={strokeWidth}
            lineJoin="round"
            listening={!isDrawing}
            onClick={(event) => {
              event.cancelBubble = true
              setEditingPolygon(selected ? null : polygon.id)
            }}
            onTap={(event) => {
              event.cancelBubble = true
              setEditingPolygon(selected ? null : polygon.id)
            }}
          />
        )
      })}

      {isDrawing && draftPoints.length > 0 && (
        <Line
          points={draftLinePoints}
          stroke={CANVAS_COLORS.brand}
          strokeWidth={strokeWidth}
          lineJoin="round"
          lineCap="round"
          listening={false}
        />
      )}

      {isDrawing &&
        draftPoints.map((point, index) => (
          <Circle
            key={`draft-${index}`}
            x={point.x}
            y={point.y}
            radius={index === 0 ? draftRadius * 1.2 : draftRadius}
            fill={index === 0 ? CANVAS_COLORS.brand : CANVAS_COLORS.surface}
            stroke={CANVAS_COLORS.brand}
            strokeWidth={strokeWidth}
            hitStrokeWidth={8 / metrics.scale}
            onClick={(event) => {
              event.cancelBubble = true
              if (index === 0) {
                onFinish()
              }
            }}
            onTap={(event) => {
              event.cancelBubble = true
              if (index === 0) {
                onFinish()
              }
            }}
          />
        ))}

      {!isDrawing &&
        polygons
          .filter((polygon) => polygon.id === editingPolygonId)
          .flatMap((polygon) =>
            polygon.points.map((point, index) => (
              <Circle
                key={`${polygon.id}-vertex-${index}`}
                x={point.x}
                y={point.y}
                radius={vertexRadius}
                fill={CANVAS_COLORS.surface}
                stroke={CANVAS_COLORS.brand}
                strokeWidth={strokeWidth}
                hitStrokeWidth={8 / metrics.scale}
                draggable
                onDragStart={handleDragStart}
                onDragMove={(event) => handleDragMove(event, polygon.id, index)}
                onDragEnd={(event) => {
                  lastValid.current = null
                  warnedDuringDrag.current = false
                  event.target.getStage()?.container().style.setProperty('cursor', 'default')
                }}
                onMouseEnter={(event) => {
                  event.target.scale({ x: 1.3, y: 1.3 })
                  event.target.getStage()?.container().style.setProperty('cursor', 'grab')
                }}
                onMouseLeave={(event) => {
                  event.target.scale({ x: 1, y: 1 })
                  event.target.getStage()?.container().style.setProperty('cursor', 'default')
                }}
                onClick={(event) => {
                  event.cancelBubble = true
                }}
                onTap={(event) => {
                  event.cancelBubble = true
                }}
              />
            )),
          )}
    </Group>
  )
}

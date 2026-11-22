// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-22，R3B-fix1
import type { KonvaEventObject } from 'konva/lib/Node'
import { useRef } from 'react'
import { Circle, Group } from 'react-konva'

import { CANVAS_COLORS } from '../../config/canvas'
import { clampPoint, type Point } from '../../lib/geometry'
import { useCaseStore } from '../../store/caseStore'
import type { CanvasMetrics } from './canvasGeometry'

interface BlindPathHandlesProps {
  metrics: CanvasMetrics
  onBlocked: (message: string) => void
}

/**
 * 已选盲道多边形的编辑顶点单独放在检测框之后绘制。
 * 这样检测框可以继续接住框内的点击，已选顶点又始终在最上层可拖动。
 */
export function BlindPathHandles({ metrics, onBlocked }: BlindPathHandlesProps) {
  const polygons = useCaseStore((state) => state.polygons)
  const isDrawing = useCaseStore((state) => state.isDrawing)
  const editingPolygonId = useCaseStore((state) => state.editingPolygonId)
  const imageWidth = useCaseStore((state) => state.imageWidth)
  const imageHeight = useCaseStore((state) => state.imageHeight)
  const showBlindPath = useCaseStore((state) => state.layers.blindPath)
  const moveVertex = useCaseStore((state) => state.moveVertex)

  const lastValid = useRef<Point | null>(null)
  const warnedDuringDrag = useRef(false)

  if (!showBlindPath || isDrawing) {
    return null
  }

  const selectedPolygon = polygons.find((polygon) => polygon.id === editingPolygonId)
  if (!selectedPolygon) {
    return null
  }

  const vertexRadius = 5 / metrics.scale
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
    vertexIndex: number,
  ) => {
    const candidate = clampPoint(
      { x: event.target.x(), y: event.target.y() },
      imageWidth,
      imageHeight,
    )
    event.target.position(candidate)
    const result = moveVertex(selectedPolygon.id, vertexIndex, candidate)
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

  return (
    <Group
      x={metrics.offsetX}
      y={metrics.offsetY}
      scaleX={metrics.scale}
      scaleY={metrics.scale}
    >
      {selectedPolygon.points.map((point, index) => (
        <Circle
          key={`${selectedPolygon.id}-vertex-${index}`}
          x={point.x}
          y={point.y}
          radius={vertexRadius}
          fill={CANVAS_COLORS.surface}
          stroke={CANVAS_COLORS.brand}
          strokeWidth={strokeWidth}
          hitStrokeWidth={8 / metrics.scale}
          draggable
          onDragStart={handleDragStart}
          onDragMove={(event) => handleDragMove(event, index)}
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
      ))}
    </Group>
  )
}
// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R3A；修改：R3A-fix1 2026-11-21；修改：R3B-fix1 2026-11-22；修改：R4B 2026-11-23
import { Circle, Group, Line } from 'react-konva'

import { CANVAS_COLORS } from '../../config/canvas'
import type { Point } from '../../lib/geometry'
import { useCaseStore } from '../../store/caseStore'
import type { CanvasMetrics } from './canvasGeometry'

interface BlindPathLayerProps {
  metrics: CanvasMetrics
  pointer: Point | null
  /** 作者工具选中盲道时，用来同时取消标准框的选中态。 */
  onSelect?: () => void
  /** 作者工具拖动新标准框时，让盲道填充不挡住画布空白处的鼠标按下。 */
  interactive?: boolean
}

function flatten(points: readonly Point[]): number[] {
  return points.flatMap((point) => [point.x, point.y])
}

export function BlindPathLayer({
  metrics,
  pointer,
  onSelect,
  interactive = true,
}: BlindPathLayerProps) {
  const polygons = useCaseStore((state) => state.polygons)
  const draftPoints = useCaseStore((state) => state.draftPoints)
  const isDrawing = useCaseStore((state) => state.isDrawing)
  const editingPolygonId = useCaseStore((state) => state.editingPolygonId)
  const showBlindPath = useCaseStore((state) => state.layers.blindPath)
  const setEditingPolygon = useCaseStore((state) => state.setEditingPolygon)

  if (!showBlindPath) {
    return null
  }

  const draftRadius = 5 / metrics.scale
  const strokeWidth = 2 / metrics.scale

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
            listening={!isDrawing && interactive}
            onClick={(event) => {
              event.cancelBubble = true
              setEditingPolygon(selected ? null : polygon.id)
              onSelect?.()
            }}
            onTap={(event) => {
              event.cancelBubble = true
              setEditingPolygon(selected ? null : polygon.id)
              onSelect?.()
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
            // 草稿圆点只做视觉提示，不参与点击命中，避免吃掉双击的第二击
            listening={false}
            perfectDrawEnabled={false}
          />
        ))}
    </Group>
  )
}

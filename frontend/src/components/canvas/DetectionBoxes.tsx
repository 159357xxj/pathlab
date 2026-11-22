// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R3A；修改：R3B 2026-11-22
import { Circle, Group, Rect, Text } from 'react-konva'

import { CANVAS_COLORS, STATUS_CANVAS_COLORS } from '../../config/canvas'
import { useCaseStore } from '../../store/caseStore'
import { useLiveDetections } from '../../lib/useLiveDetections'
import { imageToStagePoint, measureCanvasText, type CanvasMetrics } from './canvasGeometry'

const LABEL_HEIGHT = 24
const LABEL_FONT_SIZE = 14
const LABEL_PADDING = 8

interface DetectionBoxesProps {
  metrics: CanvasMetrics
}

export function DetectionBoxes({ metrics }: DetectionBoxesProps) {
  const detections = useLiveDetections()
  const threshold = useCaseStore((state) => state.threshold)
  const selectedTargetId = useCaseStore((state) => state.selectedTargetId)
  const hoveredTargetId = useCaseStore((state) => state.hoveredTargetId)
  const showBoxes = useCaseStore((state) => state.layers.detectionBoxes)
  const showMarkers = useCaseStore((state) => state.layers.analysisMarkers)
  const setSelectedTarget = useCaseStore((state) => state.setSelectedTarget)

  if (!detections || detections.length === 0) {
    return null
  }

  const visible = detections.filter((target) => target.confidence >= threshold)
  const highlightId = hoveredTargetId ?? selectedTargetId
  const imageTop = metrics.offsetY
  const imageBottom = metrics.offsetY + metrics.displayHeight
  const imageLeft = metrics.offsetX
  const imageRight = metrics.offsetX + metrics.displayWidth

  return (
    <Group>
      {showBoxes &&
        visible.map((target) => {
          const selected = target.id === selectedTargetId
          const active = target.id === highlightId
          const [x1, y1, x2, y2] = target.box
          const left = metrics.offsetX + Math.min(x1, x2) * metrics.scale
          const top = metrics.offsetY + Math.min(y1, y2) * metrics.scale
          const width = Math.abs(x2 - x1) * metrics.scale
          const height = Math.abs(y2 - y1) * metrics.scale
          const color = STATUS_CANVAS_COLORS[target.status]
          return (
            <Rect
              key={`box-${target.id}`}
              x={left}
              y={top}
              width={width}
              height={height}
              stroke={color}
              strokeWidth={selected ? 3 : 2}
              fill={CANVAS_COLORS.boxHitFill}
              opacity={highlightId && !active ? 0.35 : 1}
              shadowColor={selected ? color : undefined}
              shadowBlur={selected ? 10 : 0}
              shadowOpacity={selected ? 0.65 : 0}
              onClick={(event) => {
                event.cancelBubble = true
                setSelectedTarget(selected ? null : target.id)
              }}
              onTap={(event) => {
                event.cancelBubble = true
                setSelectedTarget(selected ? null : target.id)
              }}
            />
          )
        })}

      {showMarkers &&
        visible.map((target) => {
          const active = target.id === highlightId
          const [x1, y1, x2, y2] = target.box
          const right = metrics.offsetX + Math.max(x1, x2) * metrics.scale
          const left = metrics.offsetX + Math.min(x1, x2) * metrics.scale
          const top = metrics.offsetY + Math.min(y1, y2) * metrics.scale
          const ground = imageToStagePoint(
            { x: target.ground_point[0], y: target.ground_point[1] },
            metrics,
          )
          const labelText = `${target.label_zh} ${Math.round(target.confidence * 100)}%`
          const labelWidth = Math.min(
            measureCanvasText(labelText) + LABEL_PADDING * 2,
            Math.max(0, metrics.displayWidth - 4),
          )
          let labelX = left
          let labelY = top - LABEL_HEIGHT - 4
          if (labelY < imageTop) {
            labelY = top + 4
          }
          if (labelX + labelWidth > imageRight) {
            labelX = Math.max(imageLeft, right - labelWidth)
          }
          if (labelX < imageLeft) {
            labelX = imageLeft
          }
          labelY = Math.min(Math.max(labelY, imageTop + 2), imageBottom - LABEL_HEIGHT - 2)

          return (
            <Group
              key={`marker-${target.id}`}
              opacity={highlightId && !active ? 0.35 : 1}
              listening={false}
            >
              <Circle
                x={ground.x}
                y={ground.y}
                radius={3}
                fill={STATUS_CANVAS_COLORS[target.status]}
                stroke={CANVAS_COLORS.surface}
                strokeWidth={2}
              />
              <Rect
                x={labelX}
                y={labelY}
                width={labelWidth}
                height={LABEL_HEIGHT}
                fill={STATUS_CANVAS_COLORS[target.status]}
                cornerRadius={LABEL_HEIGHT / 2}
              />
              <Text
                x={labelX + LABEL_PADDING / 2}
                y={labelY}
                width={Math.max(0, labelWidth - LABEL_PADDING)}
                height={LABEL_HEIGHT}
                text={labelText}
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
    </Group>
  )
}

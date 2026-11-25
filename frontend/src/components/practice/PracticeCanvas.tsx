// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-25，R5B
/**
 * 练习专用画布：不显示置信度、占用状态和错误徽标。
 * 第一题只高亮当前 AI 框；第二题显示盲道；揭晓时叠加标准答案虚线框。
 */
import { ImageOff, LoaderCircle, WifiOff } from 'lucide-react'
import { Group, Image as KonvaImage, Layer, Line, Rect, Stage, Text } from 'react-konva'

import { CANVAS_COLORS, CANVAS_PADDING } from '../../config/canvas'
import type { Sample } from '../../content/schema'
import { PRACTICE_THRESHOLD, type PracticeQuestion } from '../../lib/practice'
import { sampleImageSrc } from '../../lib/samples'
import { DemoTag } from '../ui'
import { fitImageToCanvas, measureCanvasText } from '../canvas/canvasGeometry'
import { useCanvasImage } from '../canvas/useCanvasImage'
import { useElementSize } from '../canvas/useElementSize'

const LABEL_HEIGHT = 24
const LABEL_FONT_SIZE = 14
const LABEL_PADDING = 8

interface PracticeCanvasProps {
  sample: Sample
  question: PracticeQuestion | null
  revealed: boolean
  index: number
  total: number
}

function leftEdge(box: readonly number[]): number {
  return Math.min(box[0], box[2])
}

export function PracticeCanvas({
  sample,
  question,
  revealed,
  index,
  total,
}: PracticeCanvasProps) {
  const { ref, size } = useElementSize<HTMLDivElement>()
  const { image, failed } = useCanvasImage(sampleImageSrc(sample.image))
  const metrics = fitImageToCanvas(
    size.width,
    size.height,
    sample.width,
    sample.height,
    CANVAS_PADDING,
  )

  const showBlindPath = question?.kind === 'occupancy'
  const currentDetectionId = question?.detectionId ?? null
  const standardBox =
    question?.standardBox && (question.isMissed || revealed)
      ? question.standardBox
      : null
  const visibleDetections = sample.detections
    .filter((detection) => detection.confidence >= PRACTICE_THRESHOLD)
    .slice()
    .sort((first, second) => leftEdge(first.box) - leftEdge(second.box))

  const imageTop = metrics.offsetY
  const imageBottom = metrics.offsetY + metrics.displayHeight
  const imageLeft = metrics.offsetX
  const imageRight = metrics.offsetX + metrics.displayWidth

  const boxScreen = (box: readonly number[]) => {
    const [x1, y1, x2, y2] = box
    return {
      left: metrics.offsetX + Math.min(x1, x2) * metrics.scale,
      top: metrics.offsetY + Math.min(y1, y2) * metrics.scale,
      width: Math.abs(x2 - x1) * metrics.scale,
      height: Math.abs(y2 - y1) * metrics.scale,
    }
  }

  return (
    <div className="flex h-full min-h-[320px] w-full flex-col rounded-control bg-panel">
      <div className="relative z-30 flex shrink-0 flex-wrap items-center gap-2 px-3 pb-2 pt-3">
        {sample.placeholder ? (
          <span data-testid="teaching-schematic-tag" className="inline-flex shrink-0">
            <DemoTag
              text="教学示意 · 占位示例，待替换为真实照片"
              className="whitespace-nowrap"
            />
          </span>
        ) : null}
        <span className="inline-flex items-center gap-2 rounded-pill bg-brand-soft px-3 py-1 text-sm font-semibold text-brand-ink shadow-card">
          <WifiOff className="size-3.5" aria-hidden="true" />
          预设示例 · 离线可用
        </span>
      </div>

      <div
        ref={ref}
        className="relative min-h-0 flex-1"
        data-testid="practice-stage"
        data-image-ready={image ? 'true' : 'false'}
        data-sample-id={sample.id}
        data-question-kind={question?.kind ?? 'none'}
        data-question-index={index}
        data-question-total={total}
        data-revealed={revealed ? 'true' : 'false'}
        data-show-blind-path={showBlindPath ? 'true' : 'false'}
        data-standard-box={standardBox ? 'true' : 'false'}
        data-highlighted-target={currentDetectionId ?? ''}
        role="group"
        aria-label={
          question
            ? `练习画布，第 ${index + 1} 题：${question.targetLabel}`
            : '练习画布'
        }
      >
        <div className="absolute inset-0 overflow-hidden rounded-control">
          {size.width > 0 && size.height > 0 && (
            <Stage width={size.width} height={size.height} listening={false}>
              <Layer>
                <Rect
                  width={size.width}
                  height={size.height}
                  fill={CANVAS_COLORS.surface2}
                />
                {image ? (
                  <KonvaImage
                    image={image}
                    x={metrics.offsetX}
                    y={metrics.offsetY}
                    width={metrics.displayWidth}
                    height={metrics.displayHeight}
                  />
                ) : null}
              </Layer>

              <Layer>
                {showBlindPath
                  ? sample.polygons.map((polygon, polygonIndex) => (
                      <Line
                        key={`practice-polygon-${polygonIndex}`}
                        points={polygon.flatMap(([x, y]) => [
                          metrics.offsetX + x * metrics.scale,
                          metrics.offsetY + y * metrics.scale,
                        ])}
                        closed
                        fill={CANVAS_COLORS.polygonFill}
                        stroke={CANVAS_COLORS.brand}
                        strokeWidth={2}
                        listening={false}
                      />
                    ))
                  : null}

                {visibleDetections.map((detection) => {
                  const box = boxScreen(detection.box)
                  const active = detection.id === currentDetectionId
                  return (
                    <Rect
                      key={`practice-ai-box-${detection.id}`}
                      x={box.left}
                      y={box.top}
                      width={box.width}
                      height={box.height}
                      stroke={CANVAS_COLORS.info}
                      strokeWidth={active ? 3 : 2}
                      opacity={currentDetectionId && !active ? 0.22 : 1}
                      shadowColor={active ? CANVAS_COLORS.info : undefined}
                      shadowBlur={active ? 9 : 0}
                      shadowOpacity={active ? 0.45 : 0}
                      listening={false}
                    />
                  )
                })}

                {question?.detectionId ? (
                  (() => {
                    const detection = visibleDetections.find(
                      (item) => item.id === question.detectionId,
                    )
                    if (!detection) {
                      return null
                    }
                    const box = boxScreen(detection.box)
                    const labelText = question.targetLabel
                    const labelWidth = Math.min(
                      measureCanvasText(labelText) + LABEL_PADDING * 2,
                      Math.max(0, metrics.displayWidth - 4),
                    )
                    let labelX = box.left
                    let labelY = box.top - LABEL_HEIGHT - 4
                    if (labelY < imageTop) {
                      labelY = box.top + 4
                    }
                    if (labelX + labelWidth > imageRight) {
                      labelX = Math.max(imageLeft, box.left + box.width - labelWidth)
                    }
                    labelX = Math.max(imageLeft, Math.min(labelX, imageRight - labelWidth))
                    labelY = Math.min(
                      Math.max(labelY, imageTop + 2),
                      imageBottom - LABEL_HEIGHT - 2,
                    )
                    return (
                      <Group listening={false}>
                        <Rect
                          x={labelX}
                          y={labelY}
                          width={labelWidth}
                          height={LABEL_HEIGHT}
                          fill={CANVAS_COLORS.info}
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
                        />
                      </Group>
                    )
                  })()
                ) : null}

                {standardBox
                  ? (() => {
                      const box = boxScreen(standardBox)
                      const labelText = '标准答案'
                      const labelWidth =
                        measureCanvasText(labelText) + LABEL_PADDING * 2
                      let labelX = box.left
                      let labelY = box.top + box.height + 4
                      if (labelY + LABEL_HEIGHT > imageBottom) {
                        labelY = box.top - LABEL_HEIGHT - 4
                      }
                      labelX = Math.max(
                        imageLeft,
                        Math.min(labelX, imageRight - labelWidth),
                      )
                      labelY = Math.min(
                        Math.max(labelY, imageTop + 2),
                        imageBottom - LABEL_HEIGHT - 2,
                      )
                      return (
                        <Group listening={false}>
                          <Rect
                            x={box.left}
                            y={box.top}
                            width={box.width}
                            height={box.height}
                            stroke={CANVAS_COLORS.text}
                            strokeWidth={2}
                            dash={[8, 6]}
                          />
                          <Rect
                            x={labelX}
                            y={labelY}
                            width={Math.min(
                              labelWidth,
                              Math.max(0, metrics.displayWidth),
                            )}
                            height={LABEL_HEIGHT}
                            fill={CANVAS_COLORS.text}
                            cornerRadius={4}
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
                          />
                        </Group>
                      )
                    })()
                  : null}
              </Layer>
            </Stage>
          )}
        </div>

        {!image && !failed ? (
          <span className="absolute inset-0 flex items-center justify-center bg-surface/60">
            <LoaderCircle className="size-5 animate-spin text-brand-ink" aria-hidden="true" />
            <span className="ml-2 text-sm text-secondary">正在载入图片…</span>
          </span>
        ) : null}
        {failed ? (
          <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-panel text-sm text-secondary">
            <ImageOff className="size-5" aria-hidden="true" />
            练习图片加载失败，请返回检测页重新选择示例。
          </span>
        ) : null}

        {revealed &&
        question?.kind === 'box' &&
        question.standardAnswer === 'false_positive' ? (
          <span className="pointer-events-none absolute left-3 top-3 rounded-pill bg-primary/85 px-3 py-1 text-sm font-medium text-surface shadow-card">
            标准答案：这里没有障碍物
          </span>
        ) : null}
      </div>
    </div>
  )
}
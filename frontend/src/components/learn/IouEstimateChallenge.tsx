// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-26，R6B；修改：R6B-fix1 2026-11-28
import { ArrowRight, Calculator, RotateCcw } from 'lucide-react'
import { useState } from 'react'

import { IOU_BOARD_COLORS } from '../../config/canvas'
import type { LessonContent } from '../../content/lessonSchema'
import { iouChallengeItems } from '../../content/iouChallenges'
import type { IouChallengeItem } from '../../content/iouChallengeSchema'
import { fillLessonText } from '../../content/lessons'
import { iou, type Box } from '../../lib/geometry'
import { boxIntersection, closedPath, unionOutline } from '../../lib/iouBoard'
import { Button, DemoTag, Slider } from '../ui'

const PREVIEW_VIEW_BOX = '60 40 420 300'

function PairPreview({ item }: { item: IouChallengeItem }) {
  const intersection = boxIntersection(item.boxA, item.boxB)
  const outlines = unionOutline(item.boxA, item.boxB)

  return (
    <svg
      viewBox={PREVIEW_VIEW_BOX}
      className="w-full select-none rounded-control border border-line"
      role="img"
      aria-label={`第 ${item.id} 组的两个框：黄框固定，蓝框偏移。`}
      data-testid="iou-challenge-preview"
    >
      <rect x="0" y="0" width="640" height="400" fill={IOU_BOARD_COLORS.boardBackground} />
      {outlines.map((loop, index) => (
        <path
          key={`preview-union-${index}`}
          d={closedPath(loop)}
          fill="none"
          stroke={IOU_BOARD_COLORS.union}
          strokeWidth="2"
          strokeDasharray="7 5"
        />
      ))}
      {intersection ? (
        <rect
          x={intersection[0]}
          y={intersection[1]}
          width={intersection[2] - intersection[0]}
          height={intersection[3] - intersection[1]}
          fill={IOU_BOARD_COLORS.intersectionFill}
          stroke={IOU_BOARD_COLORS.intersectionStroke}
          strokeWidth="1"
        />
      ) : null}
      {[item.boxA, item.boxB].map((box: Box, index) => (
        <rect
          key={`preview-box-${index}`}
          x={box[0]}
          y={box[1]}
          width={box[2] - box[0]}
          height={box[3] - box[1]}
          fill="none"
          stroke={index === 0 ? IOU_BOARD_COLORS.boxA : IOU_BOARD_COLORS.boxB}
          strokeWidth="3"
        />
      ))}
    </svg>
  )
}

interface IouEstimateChallengeProps {
  copy: LessonContent['sections']['iou']
}

export function IouEstimateChallenge({ copy }: IouEstimateChallengeProps) {
  const [index, setIndex] = useState(0)
  const [estimate, setEstimate] = useState(0.5)
  const [revealed, setRevealed] = useState(false)

  const item = iouChallengeItems[index]
  const actual = iou(item.boxA, item.boxB)
  const error = Math.abs(estimate - actual)
  const feedback =
    copy.estimateFeedback.find((band) => error <= band.maxError) ??
    copy.estimateFeedback[copy.estimateFeedback.length - 1]
  const isLast = index === iouChallengeItems.length - 1

  const next = () => {
    setIndex((current) => (current + 1) % iouChallengeItems.length)
    setEstimate(0.5)
    setRevealed(false)
  }

  const restart = () => {
    setIndex(0)
    setEstimate(0.5)
    setRevealed(false)
  }

  return (
    <div
      className="mt-4 rounded-card border border-line bg-surface p-5"
      data-testid="iou-challenge2"
      data-revealed={revealed ? 'true' : 'false'}
      data-group={item.id}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-lg font-semibold text-primary">
            {copy.challenge2Title}
          </h3>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-secondary">
            {copy.challenge2Intro}
          </p>
        </div>
        <span
          className="rounded-pill border border-line bg-panel px-3 py-1 text-sm text-secondary"
          data-testid="iou-challenge-progress"
        >
          {fillLessonText(copy.progress, {
            index: index + 1,
            total: iouChallengeItems.length,
          })}
        </span>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.85fr)]">
        <div className="min-w-0">
          <div className="relative mx-auto w-full max-w-[440px]">
            <DemoTag
              text={copy.estimateTag}
              className="absolute left-2 top-2 z-10 shadow-card"
            />
            <PairPreview item={item} />
          </div>
          <p className="mt-2 text-sm leading-relaxed text-secondary">{item.caption}</p>
        </div>

        <div className="min-w-0 rounded-card border border-line bg-panel/60 p-4">
          <Slider
            label={copy.estimateLabel}
            value={estimate}
            min={0}
            max={1}
            step={0.01}
            help={copy.estimateHint}
            disabled={revealed}
            onChange={(value) => setEstimate(value)}
            inputTestId="iou-estimate-slider"
          />

          {/* 揭晓按钮揭晓后保留为禁用状态：位置不跳动，也不会因为按钮突然消失而误触。 */}
          <Button
            className="mt-3 w-full"
            onClick={() => setRevealed(true)}
            disabled={revealed}
            data-testid="iou-reveal"
          >
            <Calculator className="size-4" aria-hidden="true" />
            {revealed ? copy.revealedLabel : copy.reveal}
          </Button>

          {revealed ? (
            <div className="mt-3 space-y-2" data-testid="iou-reveal-result">
              <p className="flex items-baseline justify-between gap-2 text-sm">
                <span className="text-secondary">{copy.actualLabel}</span>
                <span
                  className="text-2xl font-bold tabular-nums text-primary"
                  data-testid="iou-actual"
                >
                  {actual.toFixed(2)}
                </span>
              </p>
              <p className="flex items-baseline justify-between gap-2 text-sm">
                <span className="text-secondary">{copy.estimateErrorLabel}</span>
                <span
                  className="text-base font-semibold tabular-nums text-brand-ink"
                  data-testid="iou-estimate-error"
                >
                  {error.toFixed(2)}
                </span>
              </p>
              <p
                className="rounded-control bg-info-soft px-3 py-2 text-sm leading-relaxed text-info-ink"
                data-testid="iou-feedback"
              >
                {feedback.text}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {isLast ? (
                  <Button variant="secondary" onClick={restart} data-testid="iou-restart">
                    <RotateCcw className="size-4" aria-hidden="true" />
                    {copy.restartGroups}
                  </Button>
                ) : (
                  <Button onClick={next} data-testid="iou-next">
                    {copy.nextGroup}
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Button>
                )}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
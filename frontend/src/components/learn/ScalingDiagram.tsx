// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-26，R6A
import { ArrowRight } from 'lucide-react'

import type { LessonContent } from '../../content/lessonSchema'
import { DemoTag } from '../ui'

type ScalingCopy = LessonContent['sections']['steps']

interface ScalingDiagramProps {
  imageUrl: string
  imageWidth: number
  imageHeight: number
  imageAlt: string
  copy: ScalingCopy
}

/** 只解释“等比缩放 + 补边到 640×640”，不冒充模型的真实预处理截图。 */
export function ScalingDiagram({
  imageUrl,
  imageWidth,
  imageHeight,
  imageAlt,
  copy,
}: ScalingDiagramProps) {
  const landscape = imageWidth >= imageHeight
  const paddingPercent = landscape
    ? ((1 - Math.min(1, imageHeight / imageWidth)) / 2) * 100
    : ((1 - Math.min(1, imageWidth / imageHeight)) / 2) * 100

  return (
    <div
      className="relative flex h-full min-h-[390px] flex-col justify-center overflow-hidden rounded-card border border-line bg-panel p-4 pt-14"
      data-testid="scaling-demo"
    >
      <DemoTag className="absolute left-4 top-4 z-10" />
      <div className="flex flex-1 items-center justify-center gap-2 sm:gap-4">
        <figure className="min-w-0 flex-1">
          <div className="mx-auto w-full max-w-[210px] overflow-hidden rounded-control border border-line bg-surface shadow-card">
            <img
              src={imageUrl}
              alt={imageAlt}
              className="aspect-[4/3] w-full object-cover"
              draggable={false}
            />
          </div>
          <figcaption className="mt-2 text-center text-sm text-secondary">
            <span className="font-medium text-primary">{copy.scalingOriginal}</span>
            <br />
            {imageWidth} × {imageHeight}
          </figcaption>
        </figure>

        <ArrowRight className="size-6 shrink-0 text-brand-ink" aria-hidden="true" />

        <figure className="min-w-0 flex-1">
          <div
            className="relative mx-auto aspect-square w-full max-w-[210px] overflow-hidden rounded-control border-2 border-brand/50 bg-surface shadow-card"
            aria-label="640×640 的模型输入示意"
          >
            <img
              src={imageUrl}
              alt={`${imageAlt}缩放并补边后的示意`}
              className="absolute inset-0 size-full object-contain"
              draggable={false}
            />
            {paddingPercent > 1 ? (
              landscape ? (
                <>
                  <span
                    className="absolute inset-x-0 top-0 flex items-center justify-center bg-brand-soft/80 text-sm font-medium text-brand-ink"
                    style={{ height: `${paddingPercent}%` }}
                  >
                    {copy.scalingPadding}
                  </span>
                  <span
                    className="absolute inset-x-0 bottom-0 flex items-center justify-center bg-brand-soft/80 text-sm font-medium text-brand-ink"
                    style={{ height: `${paddingPercent}%` }}
                  >
                    {copy.scalingPadding}
                  </span>
                </>
              ) : (
                <>
                  <span
                    className="absolute inset-y-0 left-0 flex items-center justify-center bg-brand-soft/80 text-sm font-medium text-brand-ink [writing-mode:vertical-rl]"
                    style={{ width: `${paddingPercent}%` }}
                  >
                    {copy.scalingPadding}
                  </span>
                  <span
                    className="absolute inset-y-0 right-0 flex items-center justify-center bg-brand-soft/80 text-sm font-medium text-brand-ink [writing-mode:vertical-rl]"
                    style={{ width: `${paddingPercent}%` }}
                  >
                    {copy.scalingPadding}
                  </span>
                </>
              )
            ) : null}
            <span className="absolute bottom-2 right-2 rounded-pill bg-primary/80 px-2 py-0.5 text-sm font-semibold text-surface">
              640 × 640
            </span>
          </div>
          <figcaption className="mt-2 text-center text-sm text-secondary">
            <span className="font-medium text-primary">{copy.scalingModel}</span>
            <br />
            640 × 640
          </figcaption>
        </figure>
      </div>
      <p className="mt-3 text-center text-sm font-medium text-brand-ink">
        {copy.scalingKeepRatio}
      </p>
      <p className="mt-1 text-center text-sm text-secondary">{copy.scalingCaption}</p>
    </div>
  )
}
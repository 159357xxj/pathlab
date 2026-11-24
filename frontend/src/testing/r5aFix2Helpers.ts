// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-24，R5A-fix2
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { expect, type Page } from '@playwright/test'

import type { GroundTruth, Sample } from '../content/schema'
import { closeNotice } from './r3bHelpers'

const SAMPLE_PATH = fileURLToPath(
  new URL('../../public/samples/sample-01.json', import.meta.url),
)
const sampleOne = JSON.parse(readFileSync(SAMPLE_PATH, 'utf8')) as Sample
const foundGroundTruth = sampleOne.groundTruth.find((item) => item.id === 'g2')
if (!foundGroundTruth) {
  throw new Error('sample-01 缺少 g2')
}
const baseGroundTruth: GroundTruth = foundGroundTruth

export type FallbackVariant = 'original' | 'left' | 'full' | 'multi'

function withBox(box: [number, number, number, number]): GroundTruth {
  return { ...baseGroundTruth, box }
}

const secondGroundTruth: GroundTruth = {
  ...baseGroundTruth,
  id: 'g3',
  box: [0, 80, 1520, 1120],
}

export function fallbackSample(variant: FallbackVariant): Sample {
  const groundTruth =
    variant === 'original'
      ? [withBox([160, 120, 1440, 1080])]
      : variant === 'left'
        ? [withBox([0, 120, 1440, 1080])]
        : variant === 'full'
          ? [withBox([0, 120, 1600, 1080])]
          : [withBox([160, 120, 1440, 1080]), secondGroundTruth]

  return {
    ...sampleOne,
    detections: [],
    groundTruth,
  }
}

export function fallbackTargetIds(variant: FallbackVariant): string[] {
  return variant === 'multi' ? ['gt-g2', 'gt-g3'] : ['gt-g2']
}

export async function loadFallbackVariant(page: Page, variant: FallbackVariant) {
  const sample = fallbackSample(variant)
  await page.route('**/samples/sample-01.json', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(sample),
    })
  })

  await page.goto('/detect?sample=sample-01', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('detect-stage')).toHaveAttribute(
    'data-sample-id',
    'sample-01',
  )
  await expect(page.getByTestId('detect-stage')).toHaveAttribute(
    'data-image-ready',
    'true',
  )
  await expect(page.getByTestId('knowledge-card-group')).toHaveCount(
    fallbackTargetIds(variant).length,
  )
  await closeNotice(page)
  await expect(
    page.locator('[data-testid="knowledge-card-group"][data-card-fallback="true"]'),
  ).toHaveCount(fallbackTargetIds(variant).length)
}

export function groupForTarget(page: Page, targetId: string) {
  return page.locator(
    `[data-testid="knowledge-card-group"][data-target-id="${targetId}"]`,
  )
}

export function targetBoxFor(page: Page, targetId: string) {
  return page.locator(
    `[data-testid="missed-answer-box"][data-target-id="${targetId}"]`,
  )
}

export function boxesOverlap(
  first: { x: number; y: number; width: number; height: number },
  second: { x: number; y: number; width: number; height: number },
): boolean {
  return !(
    first.x + first.width <= second.x ||
    second.x + second.width <= first.x ||
    first.y + first.height <= second.y ||
    second.y + second.height <= first.y
  )
}
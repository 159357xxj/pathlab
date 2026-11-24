// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-24，R5A-fix1
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { expect, type Page } from '@playwright/test'

import type { Sample } from '../content/schema'
import { closeNotice } from './r3bHelpers'

const SAMPLE_PATH = fileURLToPath(
  new URL('../../public/samples/sample-01.json', import.meta.url),
)
const sampleOne = JSON.parse(readFileSync(SAMPLE_PATH, 'utf8')) as Sample

/** 只保留 g2，并把它扩展成几乎铺满原图的大框；其他元信息不变。 */
export const LARGE_TARGET_SAMPLE: Sample = {
  ...sampleOne,
  detections: [],
  groundTruth: sampleOne.groundTruth
    .filter((item) => item.id === 'g2')
    .map((item) => ({
      ...item,
      box: [160, 120, 1440, 1080],
    })),
}

export async function loadLargeTargetSample(page: Page) {
  await page.route('**/samples/sample-01.json', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(LARGE_TARGET_SAMPLE),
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
  await expect(page.getByTestId('knowledge-card-group')).toBeVisible()
  await closeNotice(page)
  await expect(page.getByTestId('knowledge-card-group')).toHaveAttribute(
    'data-card-fallback',
    'true',
  )
  await expect(page.getByTestId('knowledge-card-fallback-note')).toBeVisible()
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
// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-24，R5A-fix3
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { expect, type Page } from '@playwright/test'

import type { GroundTruth, Sample } from '../content/schema'
import { closeNotice } from './r3bHelpers'

const SAMPLE_PATH = fileURLToPath(
  new URL('../../public/samples/sample-01.json', import.meta.url),
)
const sampleOne = JSON.parse(readFileSync(SAMPLE_PATH, 'utf8')) as Sample
const foundCone = sampleOne.groundTruth.find((item) => item.id === 'g2')
if (!foundCone) {
  throw new Error('sample-01 缺少 g2')
}
const cone: GroundTruth = foundCone

export type Fix3Variant = 'auditMixed' | 'normalMixed' | 'multi'

function withBox(
  id: string,
  box: [number, number, number, number],
): GroundTruth {
  return { ...cone, id, box }
}

const variants: Record<Fix3Variant, GroundTruth[]> = {
  // 复审给的混合布局：小锥桶 + 全宽标准框。
  auditMixed: [
    withBox('g2', [665, 700, 775, 860]),
    withBox('g3', [0, 120, 1600, 1080]),
  ],
  // 一组正常内嵌、一组后备：右上小目标给卡片留出空间，下方大标准框放不下卡片。
  normalMixed: [
    withBox('g2', [1300, 100, 1550, 300]),
    withBox('g3', [0, 800, 1600, 1200]),
  ],
  // fix2 原双后备目标场景。
  multi: [
    withBox('g2', [160, 120, 1440, 1080]),
    withBox('g3', [0, 80, 1520, 1120]),
  ],
}

export function fix3Sample(variant: Fix3Variant): Sample {
  return {
    ...sampleOne,
    detections: [],
    groundTruth: variants[variant],
  }
}

export function fix3TargetIds(variant: Fix3Variant): string[] {
  return variants[variant].map((item) => `gt-${item.id}`)
}

export async function loadFix3Variant(page: Page, variant: Fix3Variant) {
  const sample = fix3Sample(variant)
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
  await expect(page.getByTestId('knowledge-card-group').first()).toBeVisible()
  await closeNotice(page)
  await page.waitForTimeout(200)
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
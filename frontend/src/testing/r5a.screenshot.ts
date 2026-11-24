// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-24，R5A
// R5A 截图：折叠/展开的知识点卡片、漏检虚线框、总开关关闭后的画面，
// 以及上传图片里“我觉得 AI 错了”的卡片。后端关闭，上传用本地图片和假响应。
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

import { expect, test, type Page } from '@playwright/test'

import {
  PROJECT_ROOT,
  addScreenshotLabel,
  closeNotice,
  stamp,
} from './r3bHelpers'
import {
  openCorrection,
  prepareUploadCorrection,
} from './r5aHelpers'

const ROUND = process.env.PATHLAB_ROUND ?? 'R5A'
const viewports = [
  { width: 1366, height: 768, name: '1366x768' },
  { width: 1920, height: 1080, name: '1920x1080' },
]

async function screenshot(
  page: Page,
  outputDir: string,
  name: string,
  viewportName: string,
) {
  await closeNotice(page)
  const time = stamp()
  await addScreenshotLabel(page, ROUND, time.label)
  await page.screenshot({
    path: path.join(outputDir, `${name}_${viewportName}_${time.file}.png`),
    fullPage: false,
  })
}

async function loadSample(page: Page) {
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
  await page.waitForTimeout(250)
}

test('R5A 双分辨率截图', async ({ page }) => {
  const outputDir = path.join(PROJECT_ROOT, 'docs', 'screenshots', ROUND)
  await mkdir(outputDir, { recursive: true })

  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })

    await loadSample(page)
    await screenshot(page, outputDir, 'detect_cards_collapsed', viewport.name)

    await page
      .locator('[data-testid="knowledge-card"][data-card-id="unknown-class"]')
      .getByTestId('knowledge-card-toggle')
      .click()
    await page.waitForTimeout(350)
    await screenshot(page, outputDir, 'detect_card_expanded', viewport.name)

    await loadSample(page)
    await screenshot(page, outputDir, 'detect_missed_dashed', viewport.name)

    await page.getByRole('switch', { name: '显示 AI 的错误' }).click()
    await expect(page.getByTestId('knowledge-card-layer')).toHaveCount(0)
    await page.waitForTimeout(200)
    await screenshot(page, outputDir, 'detect_errors_hidden', viewport.name)

    await prepareUploadCorrection(page)
    await openCorrection(page, 'item', 'occupancy')
    await page.waitForTimeout(300)
    await screenshot(page, outputDir, 'manual_correction_cards', viewport.name)

    await page
      .locator('[data-testid="knowledge-card"][data-card-id="ground-point"]')
      .getByTestId('knowledge-card-toggle')
      .click()
    await page.waitForTimeout(300)
    await screenshot(page, outputDir, 'manual_card_expanded', viewport.name)
  }
})
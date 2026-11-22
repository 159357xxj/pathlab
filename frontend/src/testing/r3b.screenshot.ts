// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-22，R3B；修改：R3B-fix1 2026-11-22
// R3B 截图：检测完成、选中目标、阈值 0.6；1366×768 与 1920×1080 各一套。
// 用 PATHLAB_ROUND=R3B-fix1 运行时，标签和输出目录会改用 R3B-fix1。
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

import { expect, test, type Page } from '@playwright/test'

import {
  PROJECT_ROOT,
  SAMPLE_IMAGE,
  addScreenshotLabel,
  closeNotice,
  drawPolygon,
  setThreshold,
  stamp,
  startDetection,
  uploadImage,
} from './r3bHelpers'

const ROUND = process.env.PATHLAB_ROUND ?? 'R3B'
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

test('R3B 检测结果、选中与阈值截图', async ({ page }) => {
  const outputDir = path.join(PROJECT_ROOT, 'docs', 'screenshots', ROUND)
  await mkdir(outputDir, { recursive: true })

  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })
    await page.goto('/detect', { waitUntil: 'networkidle' })
    await uploadImage(page, SAMPLE_IMAGE)
    await closeNotice(page)
    await drawPolygon(page)
    await startDetection(page)
    await expect(page.getByTestId('target-list')).toBeVisible({ timeout: 30_000 })
    await closeNotice(page)

    await page.getByTestId('result-panel').evaluate((element) => {
      element.scrollIntoView({ block: 'start', behavior: 'instant' as ScrollBehavior })
    })
    await page.waitForTimeout(150)
    await screenshot(page, outputDir, 'detect_results', viewport.name)

    const firstTarget = page.getByTestId('target-list').locator('button').first()
    await firstTarget.click()
    await expect(firstTarget).toHaveAttribute('aria-pressed', 'true')
    await screenshot(page, outputDir, 'detect_selected', viewport.name)

    await setThreshold(page, 0.6)
    await expect(page.getByTestId('result-count')).toContainText('共')
    await expect(page.getByTestId('target-list').locator('button')).toHaveCount(3)
    await screenshot(page, outputDir, 'detect_threshold_060', viewport.name)

    await page.getByRole('button', { name: '进入教学模式' }).click()
    await expect(page).toHaveURL(/\/learn$/)
    await expect(page.getByTestId('learn-case-thumbnail')).toBeVisible()
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
    await screenshot(page, outputDir, 'learn_case', viewport.name)
  }
})
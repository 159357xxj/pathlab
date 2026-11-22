// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-22，R4A；修改：R4A-fix1 2026-11-22
// R4A 截图：首页精选示例、示例画廊、载入示例后的检测页、错误徽标与阈值变化。
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

import { expect, test, type Page } from '@playwright/test'

import {
  PROJECT_ROOT,
  addScreenshotLabel,
  closeNotice,
  setThreshold,
  stamp,
} from './r3bHelpers'

const ROUND = process.env.PATHLAB_ROUND ?? 'R4A'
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

test('R4A 双分辨率截图', async ({ page }) => {
  const outputDir = path.join(PROJECT_ROOT, 'docs', 'screenshots', ROUND)
  await mkdir(outputDir, { recursive: true })

  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })
    await page.goto('/', { waitUntil: 'networkidle' })
    await expect(page.getByTestId('home-featured-canvas')).toHaveAttribute(
      'data-image-ready',
      'true',
    )
    await page.waitForTimeout(150)
    await screenshot(page, outputDir, 'home_featured', viewport.name)

    await page.getByTestId('home-featured-sample').getByRole('link').click()
    await expect(page.getByTestId('detect-stage')).toHaveAttribute(
      'data-sample-id',
      'sample-01',
    )
    await expect(page.getByTestId('detect-stage')).toHaveAttribute(
      'data-image-ready',
      'true',
    )
    await page.waitForTimeout(200)
    await screenshot(page, outputDir, 'detect_sample01', viewport.name)

    await page.getByTestId('region-chip-1').click()
    await page.waitForTimeout(150)
    await screenshot(
      page,
      outputDir,
      'detect_sample01_region_selected',
      viewport.name,
    )

    await page.getByTestId('open-sample-gallery').click()
    await expect(page.getByTestId('sample-card-sample-02')).toBeVisible()
    await page.waitForTimeout(150)
    await screenshot(page, outputDir, 'sample_gallery', viewport.name)

    await page.getByTestId('sample-card-sample-02').click()
    await expect(page.getByTestId('detect-stage')).toHaveAttribute(
      'data-sample-id',
      'sample-02',
    )
    await page.waitForTimeout(200)
    await screenshot(page, outputDir, 'detect_sample02_errors', viewport.name)

    const falsePositive = page.locator(
      '[data-testid="sample-error-badge"][data-error-id="ai-d3"]',
    )
    await falsePositive.click()
    await expect(page.getByRole('tooltip')).toContainText('误检')
    await screenshot(page, outputDir, 'detect_error_tooltip', viewport.name)
    await falsePositive.click()

    await setThreshold(page, 0.4)
    await expect(page.getByTestId('sample-error-layer')).toHaveAttribute(
      'data-error-count',
      '1',
    )
    await screenshot(
      page,
      outputDir,
      'detect_sample02_threshold040',
      viewport.name,
    )
  }
})
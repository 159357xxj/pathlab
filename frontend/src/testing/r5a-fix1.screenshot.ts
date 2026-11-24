// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-24，R5A-fix1
// R5A-fix1 截图：合法大目标下的折叠/展开后备卡片，两种分辨率。
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

import { expect, test, type Page } from '@playwright/test'

import {
  PROJECT_ROOT,
  addScreenshotLabel,
  closeNotice,
  stamp,
} from './r3bHelpers'
import { loadLargeTargetSample } from './r5aFix1Helpers'

const ROUND = process.env.PATHLAB_ROUND ?? 'R5A-fix1'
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

test('R5A-fix1 大框卡片双分辨率截图', async ({ page }) => {
  const outputDir = path.join(PROJECT_ROOT, 'docs', 'screenshots', ROUND)
  await mkdir(outputDir, { recursive: true })

  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })
    await loadLargeTargetSample(page)
    await page.waitForTimeout(250)
    await screenshot(page, outputDir, 'large_card_collapsed', viewport.name)

    await page.getByTestId('knowledge-card-toggle').click()
    await expect(
      page.locator('[data-testid="knowledge-card"][data-expanded="true"]'),
    ).toHaveCount(1)
    await page.waitForTimeout(300)
    await screenshot(page, outputDir, 'large_card_expanded', viewport.name)
  }
})
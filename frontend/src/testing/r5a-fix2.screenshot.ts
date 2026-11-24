// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-24，R5A-fix2
// R5A-fix2 截图：原例、左扩、全宽和多目标的后备卡片窄栏，两种分辨率。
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
  groupForTarget,
  loadFallbackVariant,
  type FallbackVariant,
} from './r5aFix2Helpers'

const ROUND = process.env.PATHLAB_ROUND ?? 'R5A-fix2'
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

async function load(
  page: Page,
  variant: FallbackVariant,
) {
  await loadFallbackVariant(page, variant)
  await page.waitForTimeout(250)
}

test('R5A-fix2 后备卡片双分辨率截图', async ({ page }) => {
  const outputDir = path.join(PROJECT_ROOT, 'docs', 'screenshots', ROUND)
  await mkdir(outputDir, { recursive: true })

  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })

    await load(page, 'original')
    await screenshot(page, outputDir, 'original_collapsed', viewport.name)
    await groupForTarget(page, 'gt-g2')
      .getByTestId('knowledge-card-toggle')
      .click()
    await expect(
      page.locator('[data-testid="knowledge-card"][data-expanded="true"]'),
    ).toHaveCount(1)
    await screenshot(page, outputDir, 'original_expanded', viewport.name)

    await load(page, 'left')
    await screenshot(page, outputDir, 'left_edge_collapsed', viewport.name)

    await load(page, 'full')
    await screenshot(page, outputDir, 'full_width_collapsed', viewport.name)

    await load(page, 'multi')
    await screenshot(page, outputDir, 'multi_target_collapsed', viewport.name)
    await groupForTarget(page, 'gt-g2')
      .getByTestId('knowledge-card-toggle')
      .click()
    await expect(
      page.locator('[data-testid="knowledge-card"][data-expanded="true"]'),
    ).toHaveCount(1)
    await screenshot(page, outputDir, 'multi_target_expanded', viewport.name)
  }
})
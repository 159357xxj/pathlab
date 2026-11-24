// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-24，R5A-fix3
// R5A-fix3 截图：混合目标避让、复审混合目标的停靠切换、以及双后备卡片
// 与画布控件的避让。所有截图带轮次和时间标签。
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
  loadFix3Variant,
  type Fix3Variant,
} from './r5aFix3Helpers'

const ROUND = process.env.PATHLAB_ROUND ?? 'R5A-fix3'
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

async function load(page: Page, variant: Fix3Variant) {
  await loadFix3Variant(page, variant)
  await page.waitForTimeout(250)
}

test('R5A-fix3 混合布局与控件避让双分辨率截图', async ({ page }) => {
  const outputDir = path.join(PROJECT_ROOT, 'docs', 'screenshots', ROUND)
  await mkdir(outputDir, { recursive: true })

  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })

    await load(page, 'normalMixed')
    await screenshot(page, outputDir, 'mixed_target_layout', viewport.name)

    await load(page, 'auditMixed')
    const tabs = page.getByTestId('knowledge-card-tab')
    if ((await tabs.count()) > 1) {
      await tabs.nth(1).click()
      await page.waitForTimeout(250)
    }
    await screenshot(page, outputDir, 'audit_mixed_tabs', viewport.name)

    await load(page, 'multi')
    const controlTabs = page.getByTestId('knowledge-card-tab')
    if ((await controlTabs.count()) > 1) {
      await controlTabs.nth(1).click()
      await page.waitForTimeout(200)
    }
    const activeGroup = groupForTarget(page, 'gt-g3')
    await activeGroup.getByTestId('knowledge-card-toggle').click()
    await expect(
      page.locator('[data-testid="knowledge-card"][data-expanded="true"]'),
    ).toHaveCount(1)
    await page.waitForTimeout(300)
    await screenshot(page, outputDir, 'multi_controls_clear', viewport.name)
  }
})
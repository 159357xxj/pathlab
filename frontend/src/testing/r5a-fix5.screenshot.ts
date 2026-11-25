// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-25，R5A-fix5
// R5A-fix5 截图：教学示意标签在复审混合、普通/后备混合和双后备布局的
// 两种分辨率下，位于示意图左上角且清楚可见。
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

import { expect, test, type Page } from '@playwright/test'

import {
  PROJECT_ROOT,
  addScreenshotLabel,
  closeNotice,
  stamp,
} from './r3bHelpers'
import { groupForTarget, loadFix3Variant, type Fix3Variant } from './r5aFix3Helpers'

const ROUND = process.env.PATHLAB_ROUND ?? 'R5A-fix5'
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

async function expandSecondTarget(page: Page) {
  const tabs = page.getByTestId('knowledge-card-tab')
  if ((await tabs.count()) > 1) {
    await tabs.nth(1).click()
    await page.waitForTimeout(150)
  }
  const group = groupForTarget(page, 'gt-g3')
  const toggle = group.getByTestId('knowledge-card-toggle')
  if ((await toggle.count()) > 0) {
    await toggle.click()
  } else {
    await group.getByTestId('knowledge-card-pill').first().click()
  }
  await expect(
    page.locator('[data-testid="knowledge-card"][data-expanded="true"]'),
  ).toHaveCount(1)
}

test('R5A-fix5 教学示意标签左上角双分辨率截图', async ({ page }) => {
  const outputDir = path.join(PROJECT_ROOT, 'docs', 'screenshots', ROUND)
  await mkdir(outputDir, { recursive: true })

  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })

    await load(page, 'auditMixed')
    await expandSecondTarget(page)
    await page.waitForTimeout(250)
    await screenshot(page, outputDir, 'audit_mixed_teaching_tag', viewport.name)

    await load(page, 'normalMixed')
    await screenshot(page, outputDir, 'normal_mixed_teaching_tag', viewport.name)

    await load(page, 'multi')
    await expandSecondTarget(page)
    await page.waitForTimeout(250)
    await screenshot(page, outputDir, 'multi_target_teaching_tag', viewport.name)
  }
})
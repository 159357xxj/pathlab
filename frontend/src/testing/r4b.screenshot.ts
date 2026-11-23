// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-23，R4B；修改：R4B-fix1 2026-11-23
// R4B 截图：作者工具空状态、检测结果、标准框编辑、导出区和 1920 布局。
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

import { expect, test, type Page } from '@playwright/test'

import {
  PROJECT_ROOT,
  addScreenshotLabel,
  stamp,
} from './r3bHelpers'
import {
  centerAuthorStage,
  closeAuthorNotice,
  createGroundTruthByDrag,
  dragGroundTruthHandle,
  drawAuthorPolygon,
  fillAuthorForm,
  runAuthorDetection,
  uploadAuthorImage,
} from './r4bHelpers'

const ROUND = process.env.PATHLAB_ROUND ?? 'R4B'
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
  await closeAuthorNotice(page)
  const time = stamp()
  await addScreenshotLabel(page, ROUND, time.label)
  await page.screenshot({
    path: path.join(outputDir, `${name}_${viewportName}_${time.file}.png`),
    fullPage: false,
  })
}

async function revealBelowNav(page: Page, testId: string) {
  await page.getByTestId(testId).evaluate((element) => {
    element.scrollIntoView({ block: 'start', behavior: 'instant' })
    window.scrollBy({ top: -80, behavior: 'instant' })
  })
  await page.waitForTimeout(180)
}

test('R4B 作者工具双分辨率截图', async ({ page }) => {
  const outputDir = path.join(PROJECT_ROOT, 'docs', 'screenshots', ROUND)
  await mkdir(outputDir, { recursive: true })

  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })
    await page.goto('/author', { waitUntil: 'networkidle' })
    await expect(page.getByTestId('author-page')).toBeVisible()
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
    await screenshot(page, outputDir, 'author_start', viewport.name)

    await uploadAuthorImage(page)
    await closeAuthorNotice(page)
    await drawAuthorPolygon(page)
    await closeAuthorNotice(page)
    await runAuthorDetection(page)
    await expect(page.getByTestId('author-ai-item-d1')).toBeVisible()
    await centerAuthorStage(page)
    await screenshot(page, outputDir, 'author_detected', viewport.name)

    await page.getByTestId('author-ai-item-d1').getByRole('button').click()
    await closeAuthorNotice(page)
    await page.getByTestId('author-gt-occupies-g1-no').click()
    await expect(page.getByTestId('author-preview')).toHaveAttribute(
      'data-occupancy-mismatch',
      '1',
    )
    await centerAuthorStage(page)
    await dragGroundTruthHandle(
      page,
      { x: 886.81 / 1600, y: 990.81 / 1200 },
      { x: 700 / 1600, y: 990.81 / 1200 },
    )
    await createGroundTruthByDrag(
      page,
      { x: 650 / 1600, y: 700 / 1200 },
      { x: 780 / 1600, y: 850 / 1200 },
    )
    await page.getByTestId('author-gt-category-g2').selectOption('traffic_cone')
    await page.getByTestId('author-gt-occupies-g2-yes').click()
    await page
      .getByTestId('author-gt-note-g2')
      .fill('锥桶立在盲道中间；COCO 80 类里没有锥桶，模型无法检出。')
    await expect(page.getByTestId('author-preview')).toHaveAttribute(
      'data-missed',
      '1',
    )
    await centerAuthorStage(page)
    await screenshot(page, outputDir, 'author_standard_boxes', viewport.name)

    await revealBelowNav(page, 'author-gt-item-g2')
    await screenshot(page, outputDir, 'author_gt_editor', viewport.name)

    await fillAuthorForm(page)
    await page.getByRole('switch', { name: '标记为占位示例' }).click()
    await revealBelowNav(page, 'author-export-card')
    await screenshot(page, outputDir, 'author_export_ready', viewport.name)
  }
})
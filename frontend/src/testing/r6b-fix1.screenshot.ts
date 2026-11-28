// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R6B-fix1
// R6B-fix1 截图：IoU 量尺、错误案例，以及“两个同类型案例”的临时验证画面，各两种分辨率。
// 临时验证画面用的是路由层模拟响应，不是真实照片，也不覆盖 R6B 的旧截图。
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

import { expect, test, type Page } from '@playwright/test'

import { PROJECT_ROOT, addScreenshotLabel, stamp } from './r3bHelpers'
import { dragOnBoard, loadLearnAt, readIou, scrollToTestId } from './r6bHelpers'
import { mockSameTypeCase } from './r6bFix1Helpers'

const ROUND = process.env.PATHLAB_ROUND ?? 'R6B-fix1'
const viewports = [
  { width: 1366, height: 768, name: '1366x768' },
  { width: 1920, height: 1080, name: '1920x1080' },
]

async function screenshot(
  page: Page,
  outputDir: string,
  name: string,
  viewportName: string,
  roundLabel = ROUND,
) {
  const time = stamp()
  await addScreenshotLabel(page, roundLabel, time.label)
  await page.screenshot({
    path: path.join(outputDir, `${name}_${viewportName}_${time.file}.png`),
    fullPage: false,
  })
}

test('R6B-fix1 双分辨率截图', async ({ page }) => {
  const outputDir = path.join(PROJECT_ROOT, 'docs', 'screenshots', ROUND)
  await mkdir(outputDir, { recursive: true })

  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })
    // 同一个 /learn 只改 hash 不会重新加载，先从空白页开始，保证拍到初始状态。
    await page.goto('about:blank')

    // IoU 主画板：配色改集中后画面应与 R6B 一致。
    await loadLearnAt(page, 'iou')
    await scrollToTestId(page, 'iou-board-section')
    await page.waitForTimeout(200)
    await screenshot(page, outputDir, 'learn_iou_board', viewport.name)

    // 拖动蓝框到 0.5 以上，确认交互没被改动影响。
    await dragOnBoard(page, { x: 285, y: 240 }, { x: 255, y: 220 })
    await expect.poll(() => readIou(page)).toBeGreaterThan(0.5)
    await page.waitForTimeout(150)
    await screenshot(page, outputDir, 'learn_iou_challenge1', viewport.name)

    // 错误案例：真实示例仍是两个不同错误类型。
    await loadLearnAt(page, 'errors')
    await scrollToTestId(page, 'learn-section-errors')
    await page.waitForTimeout(200)
    await screenshot(page, outputDir, 'learn_errors_cases', viewport.name)

    // 临时验证：两个同类型案例，只展开被点的那一张（标签注明“临时验证”）。
    await page.goto('about:blank')
    await mockSameTypeCase(page)
    await loadLearnAt(page, 'errors')
    await page
      .getByTestId('error-case-card-toggle-sample-01-unknown-class')
      .click()
    await expect(
      page.locator('[data-testid^="error-case-card-detail-"]'),
    ).toHaveCount(1)
    // 滚到两张同类卡片的知识点入口附近，让“展开一张、另一张收起”同时入镜。
    await scrollToTestId(page, 'error-case-card-sample-01-unknown-class', 300)
    await page.waitForTimeout(200)
    await screenshot(
      page,
      outputDir,
      'learn_errors_same_type_temp',
      viewport.name,
      `${ROUND} 临时验证`,
    )
  }
})
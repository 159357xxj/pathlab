// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R6B-fix2
// R6B-fix2 截图：每个分辨率、每种场景都开独立 context，拍完就关，临时响应不会串到常规画面。
// 常规画面拍前断言列表正好是 sample-01、sample-02；临时画面另名并标注“临时验证”。
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

import { expect, test, type Page } from '@playwright/test'

import { PROJECT_ROOT, addScreenshotLabel, stamp } from './r3bHelpers'
import { dragOnBoard, loadLearnAt, readIou, scrollToTestId } from './r6bHelpers'
import {
  expectNormalErrorCases,
  expectTempErrorCases,
  mockSameTypeCaseInContext,
  openScene,
} from './r6bFix2Helpers'

const ROUND = process.env.PATHLAB_ROUND ?? 'R6B-fix2'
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

test('R6B-fix2 双分辨率截图（每种场景独立 context）', async ({ browser }) => {
  const outputDir = path.join(PROJECT_ROOT, 'docs', 'screenshots', ROUND)
  await mkdir(outputDir, { recursive: true })

  for (const viewport of viewports) {
    // 常规场景：全新 context，没有任何路由。
    const normal = await openScene(browser, viewport)
    try {
      await loadLearnAt(normal.page, 'iou')
      await scrollToTestId(normal.page, 'iou-board-section')
      await normal.page.waitForTimeout(200)
      await screenshot(normal.page, outputDir, 'learn_iou_board', viewport.name)

      await dragOnBoard(normal.page, { x: 285, y: 240 }, { x: 255, y: 220 })
      await expect.poll(() => readIou(normal.page)).toBeGreaterThan(0.5)
      await normal.page.waitForTimeout(150)
      await screenshot(normal.page, outputDir, 'learn_iou_challenge1', viewport.name)

      // 常规错误案例：拍之前先断言“正好两例、没有临时案例”。
      await loadLearnAt(normal.page, 'errors')
      await expectNormalErrorCases(normal.page)
      await scrollToTestId(normal.page, 'learn-section-errors')
      await normal.page.waitForTimeout(200)
      await screenshot(normal.page, outputDir, 'learn_errors_cases', viewport.name)
    } finally {
      await normal.context.close()
    }

    // 临时场景：另一个独立 context，只在它内部装模拟路由。
    const temp = await openScene(browser, viewport)
    try {
      await mockSameTypeCaseInContext(temp.context)
      await loadLearnAt(temp.page, 'errors')
      await expectTempErrorCases(temp.page)
      await temp.page
        .getByTestId('error-case-card-toggle-sample-01-unknown-class')
        .click()
      await expect(
        temp.page.locator('[data-testid^="error-case-card-detail-"]'),
      ).toHaveCount(1)
      await scrollToTestId(
        temp.page,
        'error-case-card-sample-01-unknown-class',
        300,
      )
      await temp.page.waitForTimeout(200)
      await screenshot(
        temp.page,
        outputDir,
        'learn_errors_same_type_temp',
        viewport.name,
        `${ROUND} 临时验证`,
      )
    } finally {
      await temp.context.close()
    }
  }
})
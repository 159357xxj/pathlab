// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-26，R6B
// R6B 截图：IoU 量尺（含挑战一达成、挑战二揭晓）与典型错误案例，各两种分辨率。
// 后端关闭；教学页自动载入 public/samples 里的示例，不请求真实检测接口。
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

import { expect, test, type Page } from '@playwright/test'

import { PROJECT_ROOT, addScreenshotLabel, stamp } from './r3bHelpers'
import { setRangeValue } from './r6aHelpers'
import { dragOnBoard, loadLearnAt, readIou, scrollToTestId } from './r6bHelpers'

const ROUND = process.env.PATHLAB_ROUND ?? 'R6B'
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
  const time = stamp()
  await addScreenshotLabel(page, ROUND, time.label)
  await page.screenshot({
    path: path.join(outputDir, `${name}_${viewportName}_${time.file}.png`),
    fullPage: false,
  })
}

test('R6B 双分辨率截图', async ({ page }) => {
  const outputDir = path.join(PROJECT_ROOT, 'docs', 'screenshots', ROUND)
  await mkdir(outputDir, { recursive: true })

  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })
    // goto 到同一个 /learn 只改 hash 不会重新加载页面，上一轮的挑战状态会留在内存里；
    // 所以每种分辨率都先从空白页开始，保证截图拍到的是初始状态。
    await page.goto('about:blank')

    await loadLearnAt(page, 'iou')
    await scrollToTestId(page, 'iou-board-section')
    await screenshot(page, outputDir, 'learn_iou_board', viewport.name)

    // 挑战一达成：把蓝框拖到和黄框大半重合。
    await dragOnBoard(page, { x: 285, y: 240 }, { x: 255, y: 220 })
    await expect.poll(() => readIou(page)).toBeGreaterThan(0.5)
    await expect(page.getByTestId('iou-challenge1-done')).toBeVisible()
    await page.waitForTimeout(200)
    await screenshot(page, outputDir, 'learn_iou_challenge1', viewport.name)

    // 挑战二：第一组用 0.5 估计后揭晓，展示实际值与误差。
    await scrollToTestId(page, 'iou-challenge2')
    await setRangeValue(page, 'iou-estimate-slider', 0.5)
    await page.getByTestId('iou-reveal').click()
    await expect(page.getByTestId('iou-actual')).toBeVisible()
    await page.waitForTimeout(250)
    await screenshot(page, outputDir, 'learn_iou_challenge2', viewport.name)

    // 错误案例：案例卡片与“待补充真实案例”提示。
    await loadLearnAt(page, 'errors')
    await scrollToTestId(page, 'learn-section-errors')
    await screenshot(page, outputDir, 'learn_errors_cases', viewport.name)

    // 五种错误类型：有案例的高亮，没有案例的灰色。
    await scrollToTestId(page, 'error-type-list', 200)
    await screenshot(page, outputDir, 'learn_errors_types', viewport.name)
  }
})
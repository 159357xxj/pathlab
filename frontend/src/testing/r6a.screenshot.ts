// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-26，R6A；修改：R6A-fix1 2026-11-26
// R6A 截图：分步讲解（特征提取）、置信度阈值、盲道判断演示，各两种分辨率。
// 后端关闭；当前案例自动来自 public/samples，不请求真实检测接口。
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

import { expect, test, type Page } from '@playwright/test'

import { PROJECT_ROOT, addScreenshotLabel, stamp } from './r3bHelpers'
import { loadLearn, setRangeValue } from './r6aHelpers'

const ROUND = process.env.PATHLAB_ROUND ?? 'R6A'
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

test('R6A 双分辨率截图', async ({ page }) => {
  const outputDir = path.join(PROJECT_ROOT, 'docs', 'screenshots', ROUND)
  await mkdir(outputDir, { recursive: true })

  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })

    await loadLearn(page, 'steps')
    await page.getByTestId('learn-step-tab-2').click()
    await expect(page.getByTestId('edge-filter-demo')).toHaveAttribute(
      'data-edge-ready',
      'true',
    )
    await page.waitForTimeout(300)
    await screenshot(page, outputDir, 'learn_steps_edge_filter', viewport.name)

    await page.getByTestId('learn-step-tab-3').click()
    await expect(
      page
        .getByTestId('learn-stage-candidates')
        .getByTestId('detection-source-tag'),
    ).toHaveAttribute('data-source', 'placeholder')
    await page.waitForTimeout(250)
    await screenshot(page, outputDir, 'learn_steps_candidate_source', viewport.name)

    await loadLearn(page, 'threshold')
    await setRangeValue(page, 'learn-threshold-slider', 0.9)
    await expect(page.getByTestId('threshold-kept')).toHaveText('1')
    await page.waitForTimeout(250)
    await screenshot(page, outputDir, 'learn_threshold', viewport.name)

    await loadLearn(page, 'polygon')
    await setRangeValue(page, 'learn-threshold-slider', 0.25)
    await expect(page.getByTestId('polygon-stage')).toHaveAttribute(
      'data-image-ready',
      'true',
    )
    await page.waitForTimeout(250)
    await screenshot(page, outputDir, 'learn_polygon', viewport.name)
  }
})
// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-25，R5B
// R5B 截图：练习题目、揭晓（学生对、AI 错）和总结页，各两种分辨率。
// 后端关闭；所有数据来自 public/samples，不请求真实检测接口。
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

import { expect, test, type Page } from '@playwright/test'

import {
  PROJECT_ROOT,
  addScreenshotLabel,
  stamp,
} from './r3bHelpers'
import {
  answer,
  completeSample01Correctly,
  loadPractice,
} from './r5bHelpers'

const ROUND = process.env.PATHLAB_ROUND ?? 'R5B'
const viewports = [
  { width: 1366, height: 768, name: '1366x768' },
  { width: 1920, height: 1080, name: '1920x1080' },
]

async function screenshot(
  page: Page,
  outputDir: string,
  name: string,
  viewportName: string,
  fullPage = false,
) {
  const time = stamp()
  await addScreenshotLabel(page, ROUND, time.label)
  await page.screenshot({
    path: path.join(outputDir, `${name}_${viewportName}_${time.file}.png`),
    fullPage,
  })
}

test('R5B 双分辨率截图', async ({ page }) => {
  const outputDir = path.join(PROJECT_ROOT, 'docs', 'screenshots', ROUND)
  await mkdir(outputDir, { recursive: true })

  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })

    await loadPractice(page, 'sample-01')
    await expect(page.getByTestId('practice-stage')).toHaveAttribute(
      'data-image-ready',
      'true',
    )
    await page.waitForTimeout(300)
    await screenshot(page, outputDir, 'practice_question', viewport.name)

    await loadPractice(page, 'sample-02')
    await answer(page, 2)
    await expect(page.getByTestId('practice-feedback-title')).toHaveText(
      '这次你比 AI 判断得更准！',
    )
    await expect(page.getByTestId('practice-card-group')).toBeVisible()
    await page.waitForTimeout(300)
    await screenshot(
      page,
      outputDir,
      'practice_reveal_student_beats_ai',
      viewport.name,
    )

    await completeSample01Correctly(page)
    await expect(page.getByTestId('practice-summary')).toBeVisible()
    await page.waitForTimeout(250)
    await screenshot(page, outputDir, 'practice_summary', viewport.name, true)
  }
})
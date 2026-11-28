// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R7
// R7 截图：测验答题（含答错与知识点入口）、测验总结、404、错误边界、离线状态的检测页。
// 后端保持关闭；检测页用“关闭后端”的方式验证离线提示。
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

import { expect, test, type Page } from '@playwright/test'

import {
  PROJECT_ROOT,
  addScreenshotLabel,
  closeNotice,
  drawPolygon,
  stamp,
  uploadImage,
} from './r3bHelpers'
import { scrollToTestId } from './r6bHelpers'

const ROUND = process.env.PATHLAB_ROUND ?? 'R7'
/** 用仓库里已提交的示例照片当上传文件，避免依赖不提交的 data/raw_photos。 */
const UPLOAD_IMAGE = path.join(PROJECT_ROOT, 'frontend', 'public', 'samples', 'sample-01.jpg')
const viewports = [
  { width: 1366, height: 768, name: '1366x768' },
  { width: 1920, height: 1080, name: '1920x1080' },
]

async function screenshot(page: Page, dir: string, name: string, viewportName: string) {
  const time = stamp()
  await addScreenshotLabel(page, ROUND, time.label)
  await page.screenshot({
    path: path.join(dir, `${name}_${viewportName}_${time.file}.png`),
    fullPage: false,
  })
}

/** 一直选第一个选项，直到出现一次答错（只有答错才有知识点入口）。 */
async function answerUntilWrong(page: Page): Promise<boolean> {
  for (let round = 0; round < 3; round += 1) {
    for (let step = 0; step < 8; step += 1) {
      await page.getByTestId('quiz-option-1').click()
      await expect(page.getByTestId('quiz-feedback')).toBeVisible()
      const verdict = await page.getByTestId('quiz-verdict').innerText()
      if (verdict.includes('答错')) {
        return true
      }
      await page.getByTestId('quiz-next').click()
      if (await page.getByTestId('quiz-summary').isVisible()) {
        break
      }
    }
    if (await page.getByTestId('quiz-summary').isVisible()) {
      await page.getByTestId('quiz-restart').click()
      await expect(page.getByTestId('quiz-section')).toBeVisible()
    }
  }
  return false
}

/** 把剩下的题都用第一个选项答完，停在总结页。 */
async function finishQuiz(page: Page) {
  for (let step = 0; step < 20; step += 1) {
    if (await page.getByTestId('quiz-summary').isVisible()) {
      return
    }
    const next = page.getByTestId('quiz-next')
    if (await next.isVisible()) {
      await next.click()
      continue
    }
    await page.getByTestId('quiz-option-1').click()
  }
  await expect(page.getByTestId('quiz-summary')).toBeVisible()
}

test('R7 截图', async ({ page }) => {
  const dir = path.join(PROJECT_ROOT, 'docs', 'screenshots', ROUND)
  await mkdir(dir, { recursive: true })

  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })

    // 1. 测验答题：一直答到出现一次错题，展开解释和知识点入口。
    await page.goto('about:blank')
    await page.goto('/learn#quiz', { waitUntil: 'networkidle' })
    await expect(page.getByTestId('quiz-section')).toBeVisible()
    expect(await answerUntilWrong(page)).toBe(true)
    await page.getByTestId('quiz-card-toggle').click()
    await expect(page.getByTestId('quiz-card')).toBeVisible()
    await scrollToTestId(page, 'quiz-section', 168)
    await screenshot(page, dir, 'learn_quiz_answer', viewport.name)

    // 2. 测验总结：把剩下的题答完，显示答对题数和需要复习的知识点。
    await finishQuiz(page)
    await expect(page.getByTestId('quiz-summary')).toBeVisible()
    await scrollToTestId(page, 'quiz-summary', 168)
    await screenshot(page, dir, 'learn_quiz_summary', viewport.name)
  }

  await page.setViewportSize({ width: 1366, height: 768 })

  // 3. 404 页面。
  await page.goto('/no-such-page', { waitUntil: 'networkidle' })
  await expect(page.getByText('这个页面不存在')).toBeVisible()
  await screenshot(page, dir, 'not_found', '1366x768')

  // 4. 错误边界：开发模式下故意崩溃的页面。
  await page.goto('/dev-crash', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('error-boundary')).toBeVisible()
  await screenshot(page, dir, 'error_boundary', '1366x768')

  // 5. 离线状态的检测页：上传图片、画盲道、点检测，后端未启动。
  await page.goto('/detect', { waitUntil: 'networkidle' })
  await uploadImage(page, UPLOAD_IMAGE)
  await closeNotice(page)
  await drawPolygon(page)
  await page.getByTestId('start-detect').click()
  await expect(page.getByRole('alert')).toContainText('检测服务离线', { timeout: 30_000 })
  await expect(page.getByTestId('backend-status')).toContainText('离线')
  await screenshot(page, dir, 'detect_offline', '1366x768')
})
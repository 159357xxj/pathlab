// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R7-fix1
// R7-fix1 截图：坏锚点页面、整页错误边界、键盘加点面板、测验当前案例面板。
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

import { expect, test, type Page } from '@playwright/test'

import { PROJECT_ROOT, addScreenshotLabel, closeNotice, stamp, uploadImage } from './r3bHelpers'

const ROUND = process.env.PATHLAB_ROUND ?? 'R7-fix1'
const UPLOAD_IMAGE = path.join(PROJECT_ROOT, 'frontend', 'public', 'samples', 'sample-01.jpg')

async function screenshot(page: Page, dir: string, name: string, viewportName: string) {
  const time = stamp()
  await addScreenshotLabel(page, ROUND, time.label)
  await page.screenshot({
    path: path.join(dir, `${name}_${viewportName}_${time.file}.png`),
    fullPage: false,
  })
}

test('R7-fix1 截图', async ({ page }) => {
  const dir = path.join(PROJECT_ROOT, 'docs', 'screenshots', ROUND)
  await mkdir(dir, { recursive: true })

  // 1. 坏锚点：页面正常显示，不再白屏。
  await page.goto('/learn#%E0%A4%A', { waitUntil: 'networkidle' })
  await expect(page.getByRole('heading', { level: 1 })).toContainText('原理教学')
  await screenshot(page, dir, 'learn_bad_hash', '1366x768')

  // 2. 布局崩溃：整页兜底，带中文提示、回首页和免责声明。
  await page.goto('/detect?__crashLayout=1', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('error-boundary-app')).toBeVisible()
  await screenshot(page, dir, 'app_error_boundary', '1366x768')

  // 3. 键盘加点面板：不用鼠标也能从零标注。
  await page.goto('/detect', { waitUntil: 'networkidle' })
  await uploadImage(page, UPLOAD_IMAGE)
  await closeNotice(page)
  await page.getByRole('button', { name: '画盲道' }).click()
  const panel = page.getByTestId('keyboard-draw-panel')
  await expect(panel).toBeVisible()
  await panel.focus()
  for (const [key, times] of [
    ['ArrowLeft', 6],
    ['ArrowUp', 6],
    ['Enter', 1],
    ['ArrowRight', 16],
    ['Enter', 1],
  ] as const) {
    for (let index = 0; index < times; index += 1) {
      await page.keyboard.press(key)
    }
  }
  await expect(page.getByTestId('keyboard-draw-cursor')).toContainText('已加 2 个顶点')
  await screenshot(page, dir, 'keyboard_draw_panel', '1366x768')

  // 4. 测验“结合当前案例”的题：缩略图、阈值、检测结果来源都在题干下方。
  await page.goto('about:blank')
  await page.goto('/learn#quiz', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('quiz-section')).toBeVisible()
  for (let step = 0; step < 8; step += 1) {
    if (await page.getByTestId('quiz-current-case').isVisible().catch(() => false)) {
      break
    }
    await page.getByTestId('quiz-option-1').click()
    await expect(page.getByTestId('quiz-feedback')).toBeVisible()
    await page.getByTestId('quiz-next').click()
  }
  await expect(page.getByTestId('quiz-current-case')).toBeVisible()
  await page.getByTestId('quiz-current-case').scrollIntoViewIfNeeded()
  await page.waitForTimeout(200)
  await screenshot(page, dir, 'quiz_current_case', '1366x768')

  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.waitForTimeout(200)
  await screenshot(page, dir, 'quiz_current_case', '1920x1080')
})
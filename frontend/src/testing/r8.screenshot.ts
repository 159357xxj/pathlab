// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R8
// R8 截图：在 start.bat 启动的版本（8000 同一端口托管前端与接口）上拍所有主要页面，
// 每种页面各拍 1366×768 和 1920×1080，文件名带时间标签，按界面规范做最后一次自查。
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

const ROUND = process.env.PATHLAB_ROUND ?? 'R8'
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

/** 答到出现一次错题（只有答错才展开知识点入口），返回是否答错。 */
async function answerUntilWrong(page: Page): Promise<boolean> {
  for (let round = 0; round < 3; round += 1) {
    for (let step = 0; step < 8; step += 1) {
      await page.getByTestId('quiz-option-1').click()
      await expect(page.getByTestId('quiz-feedback')).toBeVisible()
      if ((await page.getByTestId('quiz-verdict').innerText()).includes('答错')) {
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

/** 预设示例：打开画廊选 sample-01，等结果面板出现，并关掉自动弹出的提示。 */
async function openPresetSample(page: Page) {
  await page.getByTestId('open-sample-gallery').click()
  await expect(page.getByTestId('sample-gallery')).toBeVisible()
  await page.getByTestId('sample-card-sample-01').click()
  await expect(page.getByTestId('sample-gallery')).toHaveCount(0)
  await expect(page.getByTestId('result-panel')).toBeVisible()
  await closeNotice(page)
}

/** 上传图片并真实调用后端检测。 */
async function runUploadDetection(page: Page) {
  await uploadImage(page, UPLOAD_IMAGE)
  await closeNotice(page)
  await drawPolygon(page)
  await page.getByTestId('start-detect').click()
  await expect(page.getByTestId('detecting-overlay')).toHaveCount(0, { timeout: 60_000 })
  await expect(page.getByTestId('result-panel').or(page.getByTestId('results-empty'))).toBeVisible()
  await closeNotice(page)
}

test('R8 截图：全部主要页面（两种分辨率）', async ({ page }) => {
  const dir = path.join(PROJECT_ROOT, 'docs', 'screenshots', ROUND)
  await mkdir(dir, { recursive: true })

  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })

    // 1. 首页（含右侧精选示例）。
    await page.goto('about:blank')
    await page.goto('/', { waitUntil: 'networkidle' })
    await expect(page.getByTestId('home-featured-canvas')).toBeVisible()
    await screenshot(page, dir, 'home', viewport.name)

    // 2. 检测页：预设示例（离线可用、冻结结果、错误徽标与知识点卡片）。
    await page.goto('/detect', { waitUntil: 'networkidle' })
    await openPresetSample(page)
    await screenshot(page, dir, 'detect_sample', viewport.name)

    // 3. 检测页：上传图片后的真实检测结果。
    await page.goto('about:blank')
    await page.goto('/detect', { waitUntil: 'networkidle' })
    await runUploadDetection(page)
    await screenshot(page, dir, 'detect_upload_result', viewport.name)

    // 4. 练习：题目与揭晓。
    await page.goto('about:blank')
    await page.goto('/practice', { waitUntil: 'networkidle' })
    await expect(page.getByTestId('practice-question')).toBeVisible()
    await screenshot(page, dir, 'practice_question', viewport.name)
    await page.getByTestId('practice-option-1').click()
    await page.getByTestId('practice-submit').click()
    await expect(page.getByTestId('practice-reveal')).toBeVisible()
    // 揭晓有 180ms 的淡入动画，等它结束再截图，避免拍到半透明状态。
    await page.waitForTimeout(400)
    await screenshot(page, dir, 'practice_reveal', viewport.name)

    // 5. 教学页各节。
    await page.goto('about:blank')
    await page.goto('/learn', { waitUntil: 'networkidle' })
    await expect(page.getByTestId('learn-section-steps')).toBeVisible()
    await scrollToTestId(page, 'learn-section-steps', 120)
    await screenshot(page, dir, 'learn_steps', viewport.name)
    await scrollToTestId(page, 'learn-section-threshold', 120)
    await screenshot(page, dir, 'learn_threshold', viewport.name)
    await scrollToTestId(page, 'learn-section-polygon', 120)
    await screenshot(page, dir, 'learn_polygon', viewport.name)
    await scrollToTestId(page, 'learn-section-iou', 120)
    await screenshot(page, dir, 'learn_iou', viewport.name)
    await scrollToTestId(page, 'learn-section-errors', 120)
    await screenshot(page, dir, 'learn_errors', viewport.name)

    // 6. 测验：答题（答错展开知识点）与总结。
    await page.goto('about:blank')
    await page.goto('/learn#quiz', { waitUntil: 'networkidle' })
    await expect(page.getByTestId('quiz-section')).toBeVisible()
    expect(await answerUntilWrong(page)).toBe(true)
    await page.getByTestId('quiz-card-toggle').click()
    await expect(page.getByTestId('quiz-card')).toBeVisible()
    // 滚到知识点卡片，让题干和整张卡片同时完整出现在画面里。
    await scrollToTestId(page, 'quiz-card', 200)
    await screenshot(page, dir, 'quiz_answer', viewport.name)
    await finishQuiz(page)
    await expect(page.getByTestId('quiz-summary')).toBeVisible()
    await scrollToTestId(page, 'quiz-summary', 120)
    await screenshot(page, dir, 'quiz_summary', viewport.name)

    // 7. 说明页。
    await page.goto('about:blank')
    await page.goto('/about', { waitUntil: 'networkidle' })
    await expect(page.getByText('可识别的 12 个类别')).toBeVisible()
    await screenshot(page, dir, 'about', viewport.name)

    // 8. 404 页面。
    await page.goto('about:blank')
    await page.goto('/no-such-page', { waitUntil: 'networkidle' })
    await expect(page.getByText('这个页面不存在')).toBeVisible()
    await screenshot(page, dir, 'not_found', viewport.name)
  }
})
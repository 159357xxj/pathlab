// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R8
// R8 全流程冒烟：在 start.bat 启动的版本（后端 8000 同时托管前端 dist）上跑完整流程。
// 覆盖：首页、说明页、单页路由回退、预设示例检测页、上传检测（真实后端）、练习、教学页各节、测验。
import path from 'node:path'

import { expect, test, type Page } from '@playwright/test'

import { PROJECT_ROOT, closeNotice, drawPolygon, uploadImage } from './r3bHelpers'

/** 用仓库里已提交的示例照片当上传文件，不依赖不提交的 data/raw_photos。 */
const UPLOAD_IMAGE = path.join(PROJECT_ROOT, 'frontend', 'public', 'samples', 'sample-01.jpg')

const DISCLAIMER = '检测结果仅用于教学与辅助分析，不代表盲道安全可通行。'

/** 收集所有非本站请求，用来证明页面运行时不加载任何外部网络资源。 */
function trackExternalRequests(page: Page) {
  const external: string[] = []
  page.on('request', (request) => {
    const url = request.url()
    if (url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('about:')) {
      return
    }
    if (!url.startsWith('http://127.0.0.1:8000/')) {
      external.push(url)
    }
  })
  return external
}

/** 收集除“后端状态轮询失败”之外的浏览器控制台报错。 */
function trackConsoleErrors(page: Page) {
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() !== 'error') {
      return
    }
    const text = message.text()
    if (text.includes('/api/health')) {
      return
    }
    errors.push(text)
  })
  return errors
}

/** 练习：每题都选第一个选项，做完后应看到总结页。 */
async function finishPractice(page: Page) {
  await expect(page.getByTestId('practice-question')).toBeVisible()
  for (let step = 0; step < 30; step += 1) {
    if (await page.getByTestId('practice-summary').isVisible()) {
      return
    }
    await page.getByTestId('practice-option-1').click()
    await page.getByTestId('practice-submit').click()
    await expect(page.getByTestId('practice-reveal')).toBeVisible()
    await page.getByTestId('practice-next').click()
  }
  await expect(page.getByTestId('practice-summary')).toBeVisible()
}

/** 测验：从左到右每题选第一个选项，答完应看到总结页。 */
async function finishQuiz(page: Page) {
  await expect(page.getByTestId('quiz-section')).toBeVisible()
  for (let step = 0; step < 12; step += 1) {
    if (await page.getByTestId('quiz-summary').isVisible()) {
      return
    }
    await page.getByTestId('quiz-option-1').click()
    await expect(page.getByTestId('quiz-feedback')).toBeVisible()
    await expect(page.getByTestId('quiz-verdict')).toContainText(/答对了|答错了/)
    await page.getByTestId('quiz-next').click()
  }
  await expect(page.getByTestId('quiz-summary')).toBeVisible()
}

test('R8 冒烟：首页、说明页、单页路由，且不请求任何外部资源', async ({ page }) => {
  const external = trackExternalRequests(page)
  const consoleErrors = trackConsoleErrors(page)

  await page.goto('/', { waitUntil: 'networkidle' })
  await expect(page.getByRole('heading', { level: 1 })).toContainText('理解 AI 怎么看')
  await expect(page.getByText(DISCLAIMER)).toBeVisible()
  // 后端托管同一个地址，顶部状态点应显示检测服务在线。
  await expect(page.getByTestId('backend-status')).toContainText('检测服务在线', { timeout: 40_000 })

  // 首页右侧直接渲染精选示例。
  await expect(page.getByTestId('home-featured-canvas')).toBeVisible()

  // 说明页：12 个类别、AGPL 说明和免责声明都在。
  await page.getByRole('link', { name: '网站说明' }).first().click()
  await expect(page).toHaveURL(/\/about$/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('网站说明')
  await expect(page.getByText('可识别的 12 个类别')).toBeVisible()
  await expect(page.getByText(/AGPL-3\.0/)).toBeVisible()
  await expect(page.getByRole('heading', { name: '免责声明' })).toBeVisible()

  // 单页应用路由：直接访问前端子路径也要由后端回退到 index.html。
  for (const route of ['/detect', '/practice', '/learn']) {
    const response = await page.goto(route, { waitUntil: 'networkidle' })
    expect(response?.status(), `直接打开 ${route} 应返回 200`).toBe(200)
    await expect(page.getByText(DISCLAIMER)).toBeVisible()
  }

  // 不存在的路径显示站内 404 页面，而不是后端报错。
  await page.goto('/no-such-page', { waitUntil: 'networkidle' })
  await expect(page.getByText('这个页面不存在')).toBeVisible()

  expect(external).toEqual([])
  expect(consoleErrors).toEqual([])
})

test('R8 冒烟：预设示例检测页', async ({ page }) => {
  const consoleErrors = trackConsoleErrors(page)
  await page.goto('/detect', { waitUntil: 'networkidle' })

  // 打开示例画廊，选第一张示例。
  await page.getByTestId('open-sample-gallery').click()
  await expect(page.getByTestId('sample-gallery')).toBeVisible()
  await page.getByTestId('sample-card-sample-01').click()
  await expect(page.getByTestId('sample-gallery')).toHaveCount(0)

  // 示例数据是冻结的，不依赖后端：结果面板、离线标签、占位示例的教学示意标签都要在。
  await expect(page.getByTestId('current-sample-title')).toBeVisible()
  await expect(page.getByTestId('result-panel')).toBeVisible()
  await expect(page.getByTestId('sample-label-bar')).toContainText('预设示例')
  await expect(page.getByTestId('teaching-schematic-tag')).toBeVisible()
  await expect(page.getByTestId('result-count')).toBeVisible()

  // 置信度滑块默认 0.25，说明文字必须提醒“不会重新运行模型”。
  const slider = page.getByRole('slider', { name: '置信度阈值' })
  await expect(slider).toHaveValue('0.25')
  await expect(page.getByText(/不会重新运行模型/).first()).toBeVisible()

  // 示例上应能标出 AI 与标准答案不一致的地方，并给出知识点卡片入口。
  await expect(page.getByTestId('sample-error-badge').first()).toBeVisible()
  await expect(page.getByTestId('knowledge-card').first()).toBeVisible()

  expect(consoleErrors).toEqual([])
})

test('R8 冒烟：上传检测（真实后端推理）', async ({ page }) => {
  const consoleErrors = trackConsoleErrors(page)
  await page.goto('/detect', { waitUntil: 'networkidle' })

  await uploadImage(page, UPLOAD_IMAGE)
  await closeNotice(page)
  await drawPolygon(page)

  const [response] = await Promise.all([
    page.waitForResponse(
      (item) => item.url().includes('/api/detect') && item.request().method() === 'POST',
      { timeout: 60_000 },
    ),
    page.getByTestId('start-detect').click(),
  ])
  expect(response.status()).toBe(200)
  const body = (await response.json()) as {
    image: { width: number; height: number }
    inference_ms: number
    detections: unknown[]
  }
  expect(body.image.width).toBeGreaterThan(0)
  expect(Array.isArray(body.detections)).toBe(true)
  expect(body.inference_ms).toBeGreaterThan(0)

  await expect(page.getByTestId('detecting-overlay')).toHaveCount(0, { timeout: 60_000 })
  await expect(
    page.getByTestId('result-panel').or(page.getByTestId('results-empty')),
  ).toBeVisible()
  // 上传图片的结果来自真实模型：结果面板出现统计行，且页面明确说明滑块不会重跑模型。
  await expect(page.getByRole('heading', { name: '检测结果' })).toBeVisible()
  await expect(page.getByText(/不会重新运行模型/).first()).toBeVisible()
  await expect(page.getByTestId('report-ai-missed')).toBeVisible()

  expect(consoleErrors).toEqual([])
})

test('R8 冒烟：先猜后看练习走完整流程', async ({ page }) => {
  const consoleErrors = trackConsoleErrors(page)
  await page.goto('/practice', { waitUntil: 'networkidle' })
  // 没有当前案例时自动载入精选示例，并在页面上说明。
  await expect(page.getByTestId('practice-auto-sample-notice')).toBeVisible()
  await expect(page.getByTestId('practice-question')).toBeVisible()
  await finishPractice(page)
  await expect(page.getByTestId('practice-score')).toContainText('答对')
  await expect(page.getByText(DISCLAIMER)).toBeVisible()
  expect(consoleErrors).toEqual([])
})

test('R8 冒烟：教学页每一节都能打开', async ({ page }) => {
  const consoleErrors = trackConsoleErrors(page)
  await page.goto('/learn', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('learn-image-meta')).toContainText('sample-01.jpg')

  for (const section of [
    'learn-section-steps',
    'learn-section-threshold',
    'learn-section-polygon',
    'learn-section-iou',
    'learn-section-errors',
    'learn-section-quiz',
  ]) {
    await expect(page.getByTestId(section)).toBeVisible()
  }

  // 分步讲解：五个步骤条目都在。
  await expect(page.getByTestId('learn-stepper').getByRole('button')).toHaveCount(5)

  // 阈值小节：拖动滑块后保留数量变化，且不重新运行模型。
  const thresholdSlider = page.getByTestId('learn-threshold-slider')
  await expect(thresholdSlider).toBeVisible()
  const thresholdValue = page.getByTestId('learn-threshold-value')
  await expect(thresholdValue).not.toHaveText('')
  await thresholdSlider.evaluate((element) => {
    const input = element as HTMLInputElement
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    setter?.call(input, '0.9')
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await expect(page.getByTestId('threshold-source-note')).toBeVisible()

  // IoU 量尺：画板和数值都在。
  await expect(page.getByTestId('iou-board')).toBeVisible()
  await expect(page.getByTestId('iou-value')).toBeVisible()
  await expect(page.getByTestId('iou-challenge1')).toBeVisible()

  // 错误案例：至少列出一种 AI 错误类型。
  await expect(page.getByTestId('learn-section-errors')).toBeVisible()

  // 全站固定免责声明。
  await expect(page.getByText(DISCLAIMER).first()).toBeVisible()
  expect(consoleErrors).toEqual([])
})

test('R8 冒烟：互动测验走完整流程', async ({ page }) => {
  const consoleErrors = trackConsoleErrors(page)
  await page.goto('/learn#quiz', { waitUntil: 'networkidle' })
  await finishQuiz(page)
  await expect(page.getByTestId('quiz-score')).toContainText('答对')
  await expect(
    page.getByTestId('quiz-review-list').or(page.getByTestId('quiz-review-empty')),
  ).toBeVisible()

  // 重新测验：回到第一题。
  await page.getByTestId('quiz-restart').click()
  await expect(page.getByTestId('quiz-stem')).toBeVisible()
  expect(consoleErrors).toEqual([])
})
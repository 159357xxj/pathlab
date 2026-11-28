// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R7-fix1
// R7-fix1 开发版自查：坏锚点不白屏、整页错误边界、键盘从零画盲道并微调、测验当前案例面板。
import path from 'node:path'

import { expect, test, type Page } from '@playwright/test'

import { PROJECT_ROOT, closeNotice, uploadImage } from './r3bHelpers'

const DISCLAIMER = '检测结果仅用于教学与辅助分析，不代表盲道安全可通行。'
const UPLOAD_IMAGE = path.join(PROJECT_ROOT, 'frontend', 'public', 'samples', 'sample-01.jpg')

test('坏锚点不白屏：/learn 与 /detect 都保留中文内容和固定免责声明', async ({ page }) => {
  await page.goto('/learn#%E0%A4%A', { waitUntil: 'networkidle' })
  await expect(page.getByRole('heading', { level: 1 })).toContainText('原理教学')
  await expect(page.getByTestId('learn-case-banner')).toBeVisible()
  await expect(page.locator('footer')).toContainText(DISCLAIMER)
  await expect(page.getByTestId('error-boundary')).toHaveCount(0)
  await expect(page.getByTestId('error-boundary-app')).toHaveCount(0)

  await page.goto('/detect#%E0%A4%A', { waitUntil: 'networkidle' })
  await expect(page.getByRole('heading', { level: 1 })).toContainText('盲道检测')
  await expect(page.locator('footer')).toContainText(DISCLAIMER)
  await expect(page.getByTestId('error-boundary-app')).toHaveCount(0)

  // 只有 # 或空锚点也不能出错。
  await page.goto('/learn#', { waitUntil: 'networkidle' })
  await expect(page.getByRole('heading', { level: 1 })).toContainText('原理教学')
})

test('页面级错误边界仍在，布局崩溃时整页兜底带免责声明和回首页', async ({ page }) => {
  // /dev-crash 只在开发模式注册：页面组件崩溃，由 main 里的页面级边界接住。
  await page.goto('/dev-crash', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('error-boundary')).toHaveCount(1)
  await expect(page.getByTestId('error-boundary')).toHaveAttribute('data-error-scope', 'page')
  await expect(page.getByText('页面出错了')).toBeVisible()
  await expect(page.locator('footer')).toContainText(DISCLAIMER)

  // 布局自身抛错：外层整页边界必须接住，导航没了也要有提示、回首页和免责声明。
  await page.goto('/detect?__crashLayout=1', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('error-boundary-app')).toBeVisible()
  await expect(page.getByTestId('error-boundary-app')).toHaveAttribute(
    'data-error-scope',
    'app',
  )
  await expect(page.getByText('页面出错了')).toBeVisible()
  await expect(page.locator('footer')).toContainText(DISCLAIMER)

  await page.getByRole('link', { name: '回到首页' }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('理解 AI 怎么看')
})

test('只用键盘从零画盲道、微调顶点并检测', async ({ page }) => {
  await page.goto('/detect', { waitUntil: 'networkidle' })
  await uploadImage(page, UPLOAD_IMAGE)
  await closeNotice(page)

  await page.getByRole('button', { name: '画盲道' }).click()
  const panel = page.getByTestId('keyboard-draw-panel')
  await expect(panel).toBeVisible()
  await panel.focus()

  const press = async (key: string, times = 1) => {
    for (let index = 0; index < times; index += 1) {
      await page.keyboard.press(key)
    }
  }

  // 从图片中心出发，用方向键走四个角，每到一个角回车加顶点。
  await press('ArrowLeft', 5)
  await press('ArrowUp', 5)
  await press('Enter')
  await press('ArrowRight', 15)
  await press('Enter')
  await press('ArrowDown', 10)
  await press('Enter')
  await press('ArrowLeft', 15)
  await press('Enter')
  await expect(page.getByTestId('keyboard-draw-cursor')).toContainText('已加 4 个顶点')

  await page.getByTestId('keyboard-draw-finish').click()
  await expect(page.getByTestId('polygon-count')).toHaveText('1 个')
  await expect(page.getByTestId('keyboard-draw-panel')).toHaveCount(0)

  // 刚完成的区域默认处于选中状态，顶点微调按钮已经出现，直接聚焦第 4 个顶点。
  const vertex = page.getByTestId('vertex-keyboard-4')
  await expect(vertex).toBeVisible()
  await vertex.focus()
  const before = Number(await vertex.getAttribute('data-x'))
  await page.keyboard.press('ArrowLeft')
  await expect
    .poll(async () => Number(await vertex.getAttribute('data-x')))
    .toBe(before - 1)
  // 按住 Shift 一次移动 10 像素。
  await page.keyboard.press('Shift+ArrowLeft')
  await expect
    .poll(async () => Number(await vertex.getAttribute('data-x')))
    .toBe(before - 11)

  // 画好的区域可以直接检测（真实后端）。没有后端时这一步会给出离线提示，这里要求在线。
  await page.getByTestId('start-detect').click()
  await expect(page.getByTestId('detecting-overlay')).toHaveCount(0, { timeout: 60_000 })
  await expect(page.getByTestId('result-count')).toContainText('共')
})

test('测验“结合当前案例”的题展示案例缩略图、阈值和检测结果来源', async ({ page }: { page: Page }) => {
  await page.goto('/learn#quiz', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('quiz-section')).toBeVisible()

  // 一直答到出现“结合当前案例”的那道题（每题答完立刻判分，下一题）。
  let found = false
  for (let step = 0; step < 8; step += 1) {
    const tagVisible = await page
      .getByTestId('quiz-current-case')
      .isVisible()
      .catch(() => false)
    if (tagVisible) {
      found = true
      break
    }
    await page.getByTestId('quiz-option-1').click()
    await expect(page.getByTestId('quiz-feedback')).toBeVisible()
    await page.getByTestId('quiz-next').click()
  }
  expect(found).toBe(true)

  const panel = page.getByTestId('quiz-current-case')
  await expect(panel).toHaveAttribute('data-case-ready', 'true')
  await expect(panel).toContainText('本题的当前案例')
  await expect(panel).toContainText('当前阈值')
  await expect(panel.locator('img')).toBeVisible()
  // 占位示例必须标“教学示意”，且说明这些数字来自已保存的结果、不会重新推理。
  await expect(panel).toContainText('教学示意')
  await expect(panel).toContainText('不会重新推理')
})
// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-22，R4A
// R4A 浏览器自查：后端关闭时，首页精选示例、示例画廊、检测页载入、阈值、
// 图层、红色错误徽标、拖动盲道和练习入口都能使用，且不发起 /api/detect。
import { expect, test } from '@playwright/test'

import { closeNotice, imagePoint, setThreshold } from './r3bHelpers'

test('R4A 预设示例离线闭环', async ({ page }) => {
  const pageErrors: string[] = []
  const consoleErrors: string[] = []
  let detectRequests = 0

  page.on('pageerror', (error) => pageErrors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') {
      consoleErrors.push(message.text())
    }
  })
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/api/detect')) {
      detectRequests += 1
    }
  })

  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('home-featured-sample')).toHaveAttribute(
    'data-sample-id',
    'sample-01',
  )
  await expect(page.getByTestId('home-featured-canvas')).toHaveAttribute(
    'data-image-ready',
    'true',
  )
  await expect(page.getByTestId('home-featured-canvas')).toHaveAttribute(
    'data-detection-count',
    '2',
  )

  await page.getByTestId('home-featured-sample').getByRole('link').click()
  await expect(page).toHaveURL(/\/detect$/)
  await expect(page.getByTestId('detect-stage')).toHaveAttribute(
    'data-sample-id',
    'sample-01',
  )
  await expect(page.getByTestId('detect-stage')).toHaveAttribute(
    'data-image-ready',
    'true',
  )
  await expect(page.getByText('预设示例 · 离线可用')).toBeVisible()
  await expect(page.getByText('教学示意 · 占位示例，待替换为真实照片')).toBeVisible()
  await expect(page.getByTestId('start-detect')).toBeDisabled()
  await expect(page.getByTestId('start-detect')).toContainText('示例结果已载入')
  await closeNotice(page)

  await expect(page.getByTestId('sample-error-layer')).toHaveAttribute(
    'data-error-count',
    '1',
  )
  const coneBadge = page.locator(
    '[data-testid="sample-error-badge"][data-error-id="gt-g2"]',
  )
  await expect(coneBadge).toBeVisible()
  await coneBadge.click()
  await expect(page.getByRole('tooltip')).toContainText('漏检')
  await expect(page.getByRole('tooltip')).toContainText('COCO 80 类')
  await coneBadge.click()

  await page.getByTestId('open-sample-gallery').click()
  await expect(page.getByTestId('sample-gallery')).toBeVisible()
  await expect(page.getByRole('button', { name: '关闭示例画廊' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByTestId('sample-card-sample-01')).toBeFocused()
  await expect(page.getByTestId('sample-card-sample-01')).toContainText('占位')
  await expect(page.getByTestId('sample-card-sample-02')).toContainText('含 AI 错误')
  await page.getByTestId('sample-card-sample-02').click()
  await expect(page.getByTestId('sample-gallery')).toHaveCount(0)
  await expect(page.getByTestId('detect-stage')).toHaveAttribute(
    'data-sample-id',
    'sample-02',
  )
  await closeNotice(page)

  await expect(page.getByTestId('sample-error-layer')).toHaveAttribute(
    'data-error-count',
    '2',
  )
  const falsePositive = page.locator(
    '[data-testid="sample-error-badge"][data-error-id="ai-d3"]',
  )
  await expect(falsePositive).toBeVisible()
  await falsePositive.click()
  await expect(page.getByRole('tooltip')).toContainText('误检')
  await falsePositive.click()

  await setThreshold(page, 0.4)
  await expect(page.getByTestId('sample-error-layer')).toHaveAttribute(
    'data-error-count',
    '1',
  )
  await expect(falsePositive).toHaveCount(0)
  await setThreshold(page, 0.25)

  const boxesSwitch = page.getByRole('switch', { name: '检测框' })
  await boxesSwitch.click()
  await expect(page.getByTestId('sample-error-layer')).toHaveCount(0)
  await boxesSwitch.click()
  await expect(page.getByTestId('sample-error-layer')).toHaveAttribute(
    'data-error-count',
    '2',
  )

  const pathSwitch = page.getByRole('switch', { name: '盲道区域' })
  await pathSwitch.click()
  await pathSwitch.click()
  await expect(page.getByTestId('polygon-count')).toHaveText('1 个')

  const region = page.getByTestId('region-chip-1')
  await region.click()
  const before = (await region.getAttribute('data-bounds'))?.split(',').map(Number) ?? []
  const from = await imagePoint(page, 620 / 1600, 690 / 1200)
  const to = await imagePoint(page, 450 / 1600, 706 / 1200)
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 12 })
  await page.mouse.up()
  await expect
    .poll(async () => {
      const current = (await region.getAttribute('data-bounds'))?.split(',').map(Number) ?? []
      return Math.abs(current[0] - before[0])
    })
    .toBeGreaterThan(20)

  const practice = page.getByRole('button', { name: '先猜后看练习' })
  await expect(practice).toBeEnabled()
  await practice.click()
  await expect(page).toHaveURL(/\/practice$/)

  expect(detectRequests).toBe(0)
  expect(pageErrors).toEqual([])
  expect(
    consoleErrors.filter(
      (message) =>
        !message.includes('Failed to load resource') &&
        !message.includes('net::ERR'),
    ),
  ).toEqual([])
  console.log(
    `R4A 控制台：页面异常 0 条；被过滤的离线网络日志 ${consoleErrors.length} 条。`,
  )
})

test('R4A 两种分辨率无横向滚动', async ({ page }) => {
  for (const viewport of [
    { width: 1366, height: 768 },
    { width: 1920, height: 1080 },
  ]) {
    await page.setViewportSize(viewport)
    await page.goto('/', { waitUntil: 'networkidle' })
    await expect(page.getByTestId('home-featured-sample')).toBeVisible()
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true)

    await page.goto('/detect?sample=sample-01', { waitUntil: 'networkidle' })
    await expect(page.getByTestId('detect-stage')).toHaveAttribute(
      'data-sample-id',
      'sample-01',
    )
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true)
  }
})
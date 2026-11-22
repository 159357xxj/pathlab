// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-22，R4A；修改：R4A-fix1 2026-11-22；修改：R4A-fix2 2026-11-22
// R4A 浏览器自查：后端关闭时，示例自动载入和交互路径不发起任何 /api 请求；
// 覆盖示例画廊、阈值、图层、徽标避让拖动、首页入口，以及上传后恢复服务轮询。
import path from 'node:path'

import { expect, test, type Page } from '@playwright/test'

import {
  FRONTEND_ROOT,
  closeNotice,
  imagePoint,
  setThreshold,
  uploadImage,
} from './r3bHelpers'

interface PageSignals {
  apiRequests: string[]
  pageErrors: string[]
  consoleErrors: string[]
}

function watchSignals(page: Page): PageSignals {
  const signals: PageSignals = {
    apiRequests: [],
    pageErrors: [],
    consoleErrors: [],
  }
  page.on('pageerror', (error) => signals.pageErrors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') {
      signals.consoleErrors.push(message.text())
    }
  })
  page.on('request', (request) => {
    const pathname = new URL(request.url()).pathname
    if (pathname.startsWith('/api/')) {
      signals.apiRequests.push(`${request.method()} ${pathname}`)
    }
  })
  return signals
}

async function waitForSample(page: Page, id: string) {
  await expect(page.getByTestId('detect-stage')).toHaveAttribute('data-sample-id', id)
  await expect(page.getByTestId('detect-stage')).toHaveAttribute('data-image-ready', 'true')
  await expect(page.getByTestId('backend-status')).toHaveAttribute(
    'data-monitoring',
    'false',
  )
  await closeNotice(page)
}

test('R4A 示例自动载入和超过 30 秒交互不请求任何 /api', async ({ page }) => {
  const signals = watchSignals(page)
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/detect?sample=sample-01', { waitUntil: 'networkidle' })
  await waitForSample(page, 'sample-01')
  await expect(page.getByTestId('backend-status')).toContainText('示例模式 · 离线可用')

  await page.getByTestId('open-sample-gallery').click()
  await expect(page.getByTestId('sample-card-sample-02')).toBeVisible()
  await page.getByTestId('sample-card-sample-02').click()
  await waitForSample(page, 'sample-02')

  const region = page.getByTestId('region-chip-1')
  await region.click()
  const from = await imagePoint(page, 620 / 1600, 690 / 1200)
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + 12, from.y - 4, { steps: 8 })
  await page.mouse.up()

  await page.waitForTimeout(31_000)
  expect(signals.apiRequests).toEqual([])
  expect(signals.pageErrors).toEqual([])
  expect(signals.consoleErrors).toEqual([])
  console.log('R4A 离线 31 秒：所有 /api 请求 0 条，控制台错误 0 条。')
})

test('R4A 预设示例交互：画廊、阈值、图层、错误徽标和练习入口', async ({ page }) => {
  const signals = watchSignals(page)
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/detect', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('backend-status')).toContainText('上传图片后检查服务')
  await page.getByTestId('open-sample-gallery').click()
  await expect(page.getByTestId('sample-card-sample-01')).toBeVisible()
  await page.getByTestId('sample-card-sample-01').click()
  await waitForSample(page, 'sample-01')

  await expect(page.getByText('预设示例 · 离线可用')).toBeVisible()
  await expect(page.getByText('教学示意 · 占位示例，待替换为真实照片')).toBeVisible()
  await expect(page.getByTestId('start-detect')).toBeDisabled()
  await expect(page.getByTestId('start-detect')).toContainText('示例结果已载入')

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
  await waitForSample(page, 'sample-02')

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

  const practice = page.getByRole('button', { name: '先猜后看练习' })
  await expect(practice).toBeEnabled()
  await practice.click()
  await expect(page).toHaveURL(/\/practice$/)

  expect(signals.apiRequests).toEqual([])
  expect(signals.pageErrors).toEqual([])
  expect(signals.consoleErrors).toEqual([])
})

test('R4A-01 两分辨率下红色徽标让开盲道顶点，顶点可拖且状态重判', async ({ page }) => {
  for (const viewport of [
    { width: 1366, height: 768 },
    { width: 1920, height: 1080 },
  ]) {
    const signals = watchSignals(page)
    await page.setViewportSize(viewport)
    await page.goto('/detect?sample=sample-01', { waitUntil: 'networkidle' })
    await waitForSample(page, 'sample-01')

    const badge = page.locator(
      '[data-testid="sample-error-badge"][data-error-id="gt-g2"]',
    )
    await expect(badge).toBeVisible()
    await expect(badge).toHaveAttribute('data-badge-corner', 'bottom-right')
    await badge.click()
    await expect(page.getByRole('tooltip')).toContainText('漏检')
    await badge.click()

    const region = page.getByTestId('region-chip-1')
    await region.click()

    const from = await imagePoint(page, 820 / 1600, 690 / 1200)
    const to = await imagePoint(page, 900.565 / 1600, 677.279 / 1200)
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(to.x, to.y, { steps: 14 })
    await page.mouse.up()

    await expect
      .poll(async () => {
        const bounds =
          (await region.getAttribute('data-bounds'))?.split(',').map(Number) ?? []
        return bounds[1]
      })
      .toBeLessThan(680)

    const bottomRight = await imagePoint(page, 930 / 1600, 1200 / 1200)
    const narrowed = await imagePoint(page, 600 / 1600, 1200 / 1200)
    await page.mouse.move(bottomRight.x, bottomRight.y)
    await page.mouse.down()
    await page.mouse.move(narrowed.x, narrowed.y, { steps: 14 })
    await page.mouse.up()

    await expect(page.getByTestId('target-item-d1')).toContainText('需人工复核')
    expect(signals.apiRequests).toEqual([])
    expect(signals.pageErrors).toEqual([])
    expect(signals.consoleErrors).toEqual([])
  }
})

test('R4A-01 四角同时冲突时徽标退到安全位置，真实鼠标仍能拖顶点', async ({ page }) => {
  const cases = [
    {
      viewport: { width: 1366, height: 768 },
      vertex: { x: 665, y: 700 },
      target: { x: 736.396, y: 646.643 },
      boundsIndex: 1,
      assertion: 'less' as const,
    },
    {
      viewport: { width: 1920, height: 1080 },
      vertex: { x: 775, y: 860 },
      target: { x: 847.301, y: 811.825 },
      boundsIndex: 2,
      assertion: 'greater' as const,
    },
  ]

  for (const current of cases) {
    const signals = watchSignals(page)
    await page.setViewportSize(current.viewport)
    await page.goto('/detect?sample=sample-01', { waitUntil: 'networkidle' })
    await waitForSample(page, 'sample-01')

    await page.getByRole('button', { name: '画盲道' }).click()
    await expect(page.getByTestId('draw-hint')).toBeVisible()
    const corners = [
      [665 / 1600, 700 / 1200],
      [775 / 1600, 700 / 1200],
      [775 / 1600, 860 / 1200],
      [665 / 1600, 860 / 1200],
    ] as const
    for (const [fx, fy] of corners) {
      const point = await imagePoint(page, fx, fy)
      await page.mouse.click(point.x, point.y)
      await page.waitForTimeout(90)
    }
    const first = await imagePoint(page, corners[0][0], corners[0][1])
    await page.mouse.click(first.x, first.y)
    await expect(page.getByTestId('polygon-count')).toHaveText('2 个')
    await expect(page.getByTestId('region-chip-2')).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    const badge = page.locator(
      '[data-testid="sample-error-badge"][data-error-id="gt-g2"]',
    )
    await expect(badge).toBeVisible()
    await badge.click()
    await expect(page.getByRole('tooltip')).toContainText('漏检')
    await badge.click()

    const vertex = await imagePoint(
      page,
      current.vertex.x / 1600,
      current.vertex.y / 1200,
    )
    const target = await imagePoint(
      page,
      current.target.x / 1600,
      current.target.y / 1200,
    )
    const badgeBox = await badge.boundingBox()
    expect(badgeBox).not.toBeNull()
    expect(
      vertex.x >= badgeBox!.x &&
        vertex.x <= badgeBox!.x + badgeBox!.width &&
        vertex.y >= badgeBox!.y &&
        vertex.y <= badgeBox!.y + badgeBox!.height,
    ).toBe(false)
    const pointHitsBadge = await page.evaluate(
      ({ x, y }) =>
        Boolean(
          document
            .elementFromPoint(x, y)
            ?.closest('[data-testid="sample-error-badge"]'),
        ),
      vertex,
    )
    expect(pointHitsBadge).toBe(false)

    await page.mouse.move(vertex.x, vertex.y)
    await page.mouse.down()
    await page.mouse.move(target.x, target.y, { steps: 14 })
    await page.mouse.up()

    const readBounds = async () => {
      const raw = await page.getByTestId('region-chip-2').getAttribute('data-bounds')
      return raw?.split(',').map(Number) ?? []
    }
    if (current.assertion === 'less') {
      await expect.poll(async () => (await readBounds())[current.boundsIndex]).toBeLessThan(
        650,
      )
    } else {
      await expect
        .poll(async () => (await readBounds())[current.boundsIndex])
        .toBeGreaterThan(820)
    }

    expect(signals.apiRequests).toEqual([])
    expect(signals.pageErrors).toEqual([])
    expect(signals.consoleErrors).toEqual([])
  }
})

test('R4A-07 上传图片后恢复健康检查，而空检测页不发请求', async ({ page }) => {
  let healthRequests = 0
  await page.route('**/api/health', async (route) => {
    healthRequests += 1
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ status: 'ok', model_loaded: true, model: 'yolo11n' }),
    })
  })

  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/detect', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('backend-status')).toContainText('上传图片后检查服务')
  await page.waitForTimeout(1200)
  expect(healthRequests).toBe(0)

  await uploadImage(page, path.join(FRONTEND_ROOT, 'public', 'samples', 'sample-01.jpg'))
  await expect.poll(() => healthRequests).toBeGreaterThan(0)
  await expect(page.getByTestId('backend-status')).toContainText('检测服务在线')
})

test('R4A 首页精选示例入口仍能进入检测页', async ({ page }) => {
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
  await page.getByTestId('home-featured-sample').getByRole('link').click()
  await expect(page).toHaveURL(/\/detect$/)
  await waitForSample(page, 'sample-01')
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
    await waitForSample(page, 'sample-01')
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true)
  }
})
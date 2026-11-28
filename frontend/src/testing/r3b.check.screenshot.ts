// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-22，R3B；修改：R3B-fix1 2026-11-22；修改：R7 2026-11-28
// R3B 浏览器自查：真实检测、阈值、实时占用、图层、列表联动、无盲道确认、
// 空结果、四类后端错误、离线/超时、EXIF 方向核对，以及教学页状态传递。
import { expect, test, type Page } from '@playwright/test'

import {
  EMPTY_IMAGE,
  EXIF_FIXTURE,
  SAMPLE_IMAGE,
  closeNotice,
  drawPolygon,
  imagePoint,
  setThreshold,
  startDetection,
  uploadImage,
} from './r3bHelpers'

const MOCK_RESPONSE = {
  image: { width: 800, height: 600 },
  model: 'yolo11n',
  conf_floor: 0.05,
  default_threshold: 0.25,
  review_overlap_ratio: 0.2,
  inference_ms: 1,
  detections: [],
}

async function waitForToast(page: Page, title: string) {
  await expect(page.getByRole('alert')).toContainText(title, { timeout: 10_000 })
}

test('真实检测：状态、阈值、实时重算、图层、画布列表联动和教学页', async ({
  page,
}) => {
  let detectionRequests = 0
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/api/detect')) {
      detectionRequests += 1
    }
  })

  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/detect', { waitUntil: 'networkidle' })
  await uploadImage(page, SAMPLE_IMAGE)
  await closeNotice(page)
  await drawPolygon(page)

  await expect(page.locator('[aria-current="step"]')).toHaveText('3')
  await startDetection(page)
  await expect(page.getByTestId('target-list')).toBeVisible({ timeout: 30_000 })
  await closeNotice(page)
  await expect(page.locator('[aria-current="step"]')).toHaveText('3')
  await expect(page.getByTestId('result-count')).toHaveText('显示 7 / 共 23 个检测结果')
  await expect(page.locator('[data-testid^="target-item-"]')).toHaveCount(7)

  // 第一项应当是阈值以上的疑似占用，统计与画布可见框一致。
  const firstItem = page.getByTestId('target-list').locator('button').first()
  await expect(firstItem).toContainText('疑似占用')
  await expect(page.getByTestId('stat-suspected')).toContainText('3')
  await expect(page.getByTestId('stat-review')).toContainText('0')
  await expect(page.getByTestId('stat-clear')).toContainText('4')
  await expect(page.getByTestId('stat-undetermined')).toContainText('0')
  await expect(page.getByTestId('detect-stage')).toHaveAttribute('data-visible-boxes', '7')
  await expect(page.getByTestId('target-list')).toContainText('判断依据')
  await expect(page.getByTestId('target-list')).toContainText('86%')
  await expect(page.getByRole('button', { name: '先猜后看练习' })).toBeDisabled()
  await expect(page.getByText('先猜后看练习在预设示例上可用。')).toBeVisible()

  // 悬停列表项：画布上报出当前高亮目标，其他框按实现变淡。
  await firstItem.hover()
  await expect(page.getByTestId('detect-stage')).toHaveAttribute(
    'data-highlighted-target',
    'd1',
  )

  // 点击画布上的第三个行人框：右列表对应项被选中，并滚到列表可见范围。
  const stageBox = await page.getByTestId('detect-stage').boundingBox()
  if (!stageBox) {
    throw new Error('找不到检测画布')
  }
  await page.mouse.click(stageBox.x + 4, stageBox.y + 4)
  const thirdBoxPoint = await imagePoint(page, 0.611, 0.64)
  await page.mouse.click(thirdBoxPoint.x, thirdBoxPoint.y)
  await expect(page.getByTestId('target-item-d3')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('detect-stage')).toHaveAttribute(
    'data-highlighted-target',
    'd3',
  )
  const listBox = await page.getByTestId('target-list').boundingBox()
  const itemBox = await page.getByTestId('target-item-d3').boundingBox()
  expect(listBox && itemBox).toBeTruthy()
  expect(itemBox!.y).toBeGreaterThanOrEqual(listBox!.y - 1)
  expect(itemBox!.y + itemBox!.height).toBeLessThanOrEqual(
    listBox!.y + listBox!.height + 1,
  )

  // 阈值只筛选同一次结果，0.05 → 0.6 数量变化，说明文字始终存在。
  await setThreshold(page, 0.05)
  await expect(page.locator('[data-testid^="target-item-"]')).toHaveCount(23)
  await expect(page.getByTestId('result-count')).toContainText('共 23 个检测结果')
  await setThreshold(page, 0.6)
  await expect(page.locator('[data-testid^="target-item-"]')).toHaveCount(3)
  await expect(page.getByTestId('result-count')).toContainText('显示 3 / 共 23')
  await expect(
    page.getByText(
      '滑块只是筛选本次识别的结果，不会重新运行模型；模型本次没有检出的物体，调低阈值也不会出现。',
    ),
  ).toBeVisible()

  // 阈值高到没有结果时，仍给出 COCO 80 类与网站显示 12 类的准确说明。
  await setThreshold(page, 0.95)
  await expect(page.getByTestId('results-empty')).toContainText(
    '没有检测到模型认识的目标',
  )
  await expect(page.getByTestId('results-empty')).toContainText(
    '模型支持 COCO 的 80 类，本网站只显示其中 12 类常见物体；锥桶、垃圾桶等可能识别不出来。',
  )

  // 拖动盲道顶点离开目标：状态立刻从疑似占用变成未占用，不再请求后端。
  await setThreshold(page, 0.25)
  await page.getByTestId('region-chip-1').click()
  const from = await imagePoint(page, 0.67, 0.99)
  const to = await imagePoint(page, 0.91, 0.99)
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 12 })
  await page.mouse.up()
  await expect(page.getByTestId('stat-suspected')).toContainText('1', { timeout: 5_000 })
  await expect(page.getByTestId('target-item-d2')).toContainText('未占用')
  await expect(page.getByTestId('target-item-d1')).toContainText('需人工复核')
  expect(detectionRequests).toBe(1)

  // 四个图层开关分别可关闭、再打开。
  for (const label of ['原图', '盲道区域', '检测框', '分析标记']) {
    const toggle = page.getByRole('switch', { name: label })
    await expect(toggle).toHaveAttribute('aria-checked', 'true')
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-checked', 'false')
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-checked', 'true')
  }

  // 进入教学模式后仍是同一图片、盲道和检测结果。
  await page.getByRole('button', { name: '进入教学模式' }).click()
  await expect(page).toHaveURL(/\/learn$/)
  await expect(page.getByTestId('learn-case-banner')).toBeVisible()
  await expect(page.getByTestId('learn-case-thumbnail')).toBeVisible()
  await expect(page.getByRole('link', { name: '更换图片', exact: true })).toBeVisible()
  await expect(page.getByTestId('learn-image-meta')).toContainText(
    '09_Northbound platform of CPL Xi\'erqi Station (20190912125902).jpg',
  )
  await expect(page.getByTestId('learn-image-meta')).toContainText('盲道 1 个')

  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  ).toBe(true)
})

test('R3B-01 命中回归：检测框内的已选盲道顶点在两种分辨率下都能拖动', async ({
  page,
}) => {
  let detectionRequests = 0
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/api/detect')) {
      detectionRequests += 1
    }
  })
  const IMAGE_WIDTH = 1920
  const IMAGE_HEIGHT = 1280
  const initialVertex = { x: 1564.627249, y: 667.14653 }
  const insideBoxVertex = { x: 1710, y: 667.14653 }
  const edgeVertex = { x: 1717.98, y: 667.14653 }
  const outsideBoxVertex = { x: 1453.573265, y: 667.14653 }
  const polygon = [
    initialVertex,
    { x: 1850, y: 700 },
    { x: 1850, y: 1270 },
    { x: 1750, y: 1270 },
  ].map((point) => ({
    x: point.x / IMAGE_WIDTH,
    y: point.y / IMAGE_HEIGHT,
  }))

  const regionBounds = async () => {
    const value = await page.getByTestId('region-chip-1').getAttribute('data-bounds')
    return (value ?? '').split(',').map(Number)
  }

  const dragVertex = async (
    from: { x: number; y: number },
    to: { x: number; y: number },
  ) => {
    const fromPoint = await imagePoint(
      page,
      from.x / IMAGE_WIDTH,
      from.y / IMAGE_HEIGHT,
    )
    const toPoint = await imagePoint(page, to.x / IMAGE_WIDTH, to.y / IMAGE_HEIGHT)
    await page.mouse.move(fromPoint.x, fromPoint.y)
    await page.mouse.down()
    await page.mouse.move(toPoint.x, toPoint.y, { steps: 20 })
    await page.mouse.up()
    await page.waitForTimeout(150)
  }

  const expectBoundsStart = async (expectedX: number) => {
    await expect
      .poll(async () => Math.abs((await regionBounds())[0] - expectedX))
      .toBeLessThanOrEqual(4)
  }

  for (const viewport of [
    { width: 1366, height: 768 },
    { width: 1920, height: 1080 },
  ]) {
    await page.setViewportSize(viewport)
    await page.goto('/detect', { waitUntil: 'networkidle' })
    await uploadImage(page, SAMPLE_IMAGE)
    await closeNotice(page)
    await drawPolygon(page, polygon)
    const beforeDetection = detectionRequests
    await startDetection(page)
    await expect(page.getByTestId('target-list')).toBeVisible({ timeout: 30_000 })
    await closeNotice(page)

    const afterDetection = detectionRequests
    expect(afterDetection).toBe(beforeDetection + 1)
    for (const label of ['原图', '盲道区域', '检测框', '分析标记']) {
      await expect(page.getByRole('switch', { name: label })).toHaveAttribute(
        'aria-checked',
        'true',
      )
    }
    await expect(page.getByTestId('region-chip-1')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(page.getByTestId('target-item-d1')).toContainText('需人工复核')

    // 1. 从 d1 检测框内部拖到框的右边线：顶点仍可拖动，状态实时变化。
    await dragVertex(initialVertex, edgeVertex)
    await expectBoundsStart(edgeVertex.x)
    await expect(page.getByTestId('region-chip-1')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(page.getByTestId('target-item-d1')).toContainText('未占用')
    expect(detectionRequests).toBe(afterDetection)

    // 2. 从检测框边线拖到框外：仍可拖动，状态实时变化。
    const edgeActual = await regionBounds()
    await dragVertex(
      { x: edgeActual[0], y: edgeActual[1] },
      outsideBoxVertex,
    )
    await expectBoundsStart(outsideBoxVertex.x)
    await expect(page.getByTestId('target-item-d1')).toContainText('需人工复核')
    expect(detectionRequests).toBe(afterDetection)

    // 3. 从框外再拖回框内：仍可拖动，且不触发重新检测。
    const outsideActual = await regionBounds()
    await dragVertex(
      { x: outsideActual[0], y: outsideActual[1] },
      insideBoxVertex,
    )
    await expectBoundsStart(insideBoxVertex.x)
    await expect(page.getByTestId('target-item-d1')).toContainText('未占用')
    await expect(page.getByTestId('region-chip-1')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(detectionRequests).toBe(afterDetection)
  }
})

test('不画盲道：先确认，检测结果全部为未判定', async ({ page }) => {
  await page.goto('/detect', { waitUntil: 'networkidle' })
  await uploadImage(page, SAMPLE_IMAGE)
  await closeNotice(page)
  await page.getByTestId('start-detect').click()
  await expect(page.getByTestId('unlabeled-detect-message')).toHaveText(
    '还没有标注盲道，所有目标会显示为未判定。仍然检测？',
  )
  await page.getByRole('button', { name: '仍然检测' }).click()
  await expect(page.getByTestId('target-list')).toBeVisible({ timeout: 30_000 })
  await closeNotice(page)
  await expect(page.getByTestId('stat-undetermined')).toContainText('7')
  const badges = page.getByTestId('target-list').locator('[data-testid="status-badge"]')
  await expect(badges).toHaveCount(7)
  for (const badge of await badges.all()) {
    await expect(badge).toHaveAttribute('data-status', 'undetermined')
  }
})

test('空结果提示 COCO 80 类与网站 12 类的模型局限', async ({ page }) => {
  await page.goto('/detect', { waitUntil: 'networkidle' })
  await uploadImage(page, EMPTY_IMAGE)
  await closeNotice(page)
  await page.getByTestId('start-detect').click()
  await page.getByRole('button', { name: '仍然检测' }).click()
  await expect(page.getByTestId('results-empty')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('results-empty')).toContainText(
    '没有检测到模型认识的目标',
  )
  await expect(page.getByTestId('results-empty')).toContainText(
    '模型支持 COCO 的 80 类，本网站只显示其中 12 类常见物体；锥桶、垃圾桶等可能识别不出来。',
  )
})

test('413/400/422/503 与离线各显示不同的中文提示', async ({ page }) => {
  let mode = '413'
  await page.route('**/api/detect', async (route) => {
    if (mode === 'offline') {
      await route.abort('failed')
      return
    }
    await route.fulfill({
      status: Number(mode),
      contentType: 'application/json',
      body: JSON.stringify({ error: { code: 'mock', message: 'mock' } }),
    })
  })

  await page.goto('/detect', { waitUntil: 'networkidle' })
  await uploadImage(page, SAMPLE_IMAGE)
  await closeNotice(page)
  await drawPolygon(page)

  const cases = [
    ['413', '图片太大（413）'],
    ['400', '图片无法识别（400）'],
    ['422', '盲道标注有误（422）'],
    ['503', '模型未加载（503）'],
  ] as const
  for (const [status, title] of cases) {
    mode = status
    await page.getByTestId('start-detect').click()
    await waitForToast(page, title)
    await closeNotice(page)
  }

  mode = 'offline'
  await page.getByTestId('start-detect').click()
  await waitForToast(page, '检测服务离线')
  await expect(page.getByRole('alert')).toContainText('可以先使用预设示例')
})

test('20 秒超时提示使用预设示例', async ({ page }) => {
  await page.addInitScript(() => {
    const originalFetch = window.fetch.bind(window)
    window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url.includes('/api/detect')) {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'))
          })
        })
      }
      return originalFetch(input, init)
    }
  })

  await page.goto('/detect', { waitUntil: 'networkidle' })
  await uploadImage(page, SAMPLE_IMAGE)
  await closeNotice(page)
  await drawPolygon(page)
  await page.clock.install()
  await page.getByTestId('start-detect').click()
  await expect(page.getByTestId('detecting-overlay')).toHaveCount(1)
  await page.clock.runFor(20_100)
  await waitForToast(page, '检测超时')
  await expect(page.getByRole('alert')).toContainText('可以先使用预设示例')
  await expect(page.getByTestId('detecting-overlay')).toHaveCount(0)
})

test('EXIF 方向 6：记录浏览器与后端两组尺寸；不一致时提示', async ({ page }) => {
  const logs: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'info') {
      logs.push(message.text())
    }
  })

  await page.goto('/detect', { waitUntil: 'networkidle' })
  await uploadImage(page, EXIF_FIXTURE)
  await closeNotice(page)
  await page.getByTestId('start-detect').click()
  await page.getByRole('button', { name: '仍然检测' }).click()
  await expect(page.getByTestId('result-count')).toBeVisible({ timeout: 30_000 })
  await expect
    .poll(() => logs.find((line) => line.includes('图片方向检查')))
    .toContain('浏览器显示 600×800，后端返回 600×800')

  // 伪造宽高互换的响应，验证不一致提示和两组数值确实会输出。
  await page.route('**/api/detect', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(MOCK_RESPONSE),
    })
  })
  await closeNotice(page)
  await page.getByTestId('start-detect').click()
  await page.getByRole('button', { name: '仍然检测' }).click()
  await waitForToast(page, '图片方向可能有误')
  await expect(page.getByRole('alert')).toContainText(
    '浏览器显示 600×800，后端返回 800×600',
  )
  await expect
    .poll(() => logs.find((line) => line.includes('方向可能不一致')))
    .toContain('浏览器显示 600×800，后端返回 800×600')
})

test('两种分辨率下无横向滚动，结果面板宽度符合设计规范', async ({ page }) => {
  for (const viewport of [
    { width: 1366, height: 768 },
    { width: 1920, height: 1080 },
  ]) {
    await page.setViewportSize(viewport)
    await page.goto('/detect', { waitUntil: 'networkidle' })
    await uploadImage(page, SAMPLE_IMAGE)
    await expect(page.getByTestId('start-detect')).toBeEnabled()
    const slider = page.getByRole('slider', { name: '置信度阈值' })
    await expect(slider).toHaveValue('0.25')
    await expect(slider).toBeDisabled()
    const aside = await page.getByLabel('检测操作面板').boundingBox()
    expect(aside).not.toBeNull()
    expect(aside!.width).toBeGreaterThanOrEqual(360)
    expect(aside!.width).toBeLessThanOrEqual(400)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true)
    expect(
      await page.evaluate(
        () => document.documentElement.scrollHeight - window.innerHeight,
      ),
    ).toBeLessThanOrEqual(1)
    const help = page.getByText(
      '滑块只是筛选本次识别的结果，不会重新运行模型；模型本次没有检出的物体，调低阈值也不会出现。',
    )
    await expect(help).toBeVisible()
    const size = await help.evaluate((element) =>
      Number.parseFloat(window.getComputedStyle(element).fontSize),
    )
    expect(size).toBeGreaterThanOrEqual(14)
    const clipped = await help.evaluate(
      (element) => element.scrollWidth > element.clientWidth + 1,
    )
    expect(clipped).toBe(false)
  }
})
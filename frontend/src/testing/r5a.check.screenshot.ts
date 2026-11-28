// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-24，R5A；修改：R5A-fix5 2026-11-25；修改：R7 2026-11-28
// R5A 浏览器自查：预设示例的自动卡片、漏检虚线框、展开互斥、总开关，
// 以及上传图片的“我觉得 AI 错了”三种入口。全程不请求真实后端。
import { expect, test, type Page } from '@playwright/test'

import {
  closeNotice,
  setThreshold,
} from './r3bHelpers'
import { prepareUploadCorrection } from './r5aHelpers'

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

async function loadSample(page: Page) {
  await page.goto('/detect?sample=sample-01', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('detect-stage')).toHaveAttribute(
    'data-sample-id',
    'sample-01',
  )
  await expect(page.getByTestId('detect-stage')).toHaveAttribute(
    'data-image-ready',
    'true',
  )
  await closeNotice(page)
  await expect(page.getByTestId('knowledge-card-group')).toBeVisible()
}

async function targetAndCardBoxes(page: Page) {
  const stageBox = await page.getByTestId('detect-stage').boundingBox()
  const raw = await page
    .getByTestId('detect-stage')
    .getAttribute('data-image-rect')
  const groupBox = await page.getByTestId('knowledge-card-group').boundingBox()
  if (!stageBox || !raw || !groupBox) {
    throw new Error('找不到画布、图片矩形或知识卡片位置')
  }
  const [offsetX, offsetY, width, height] = raw.split(',').map(Number)
  const target = {
    left: stageBox.x + offsetX + (665 / 1600) * width,
    top: stageBox.y + offsetY + (700 / 1200) * height,
    right: stageBox.x + offsetX + (775 / 1600) * width,
    bottom: stageBox.y + offsetY + (860 / 1200) * height,
  }
  return {
    stageBox,
    target,
    groupBox: {
      x: groupBox.x,
      y: groupBox.y,
      width: groupBox.width,
      height: groupBox.height,
      left: groupBox.x,
      top: groupBox.y,
      right: groupBox.x + groupBox.width,
      bottom: groupBox.y + groupBox.height,
    },
  }
}

function overlaps(
  first: { left: number; top: number; right: number; bottom: number },
  second: { left: number; top: number; right: number; bottom: number },
) {
  return !(
    first.right <= second.left ||
    second.right <= first.left ||
    first.bottom <= second.top ||
    second.bottom <= first.top
  )
}

test('R5A 预设示例：自动卡片、漏检虚线框、单张展开和总开关', async ({ page }) => {
  const signals = watchSignals(page)
  await page.setViewportSize({ width: 1366, height: 768 })
  await loadSample(page)

  expect(signals.apiRequests).toEqual([])
  await expect(page.getByTestId('backend-status')).toContainText('示例模式 · 离线可用')
  await expect(page.getByTestId('sample-error-layer')).toHaveAttribute(
    'data-error-count',
    '1',
  )
  await expect(page.getByTestId('sample-error-layer')).toHaveAttribute(
    'data-card-count',
    '2',
  )

  const coneCard = page.locator(
    '[data-testid="knowledge-card"][data-card-id="unknown-class"]',
  )
  await expect(coneCard).toContainText('模型不认识的物体')
  await expect(coneCard).toContainText('只认识 COCO 的 80 类物体')
  await expect(coneCard).toHaveAttribute('data-expanded', 'false')
  await expect(
    page.locator('[data-testid="knowledge-card-pill"][data-card-id="missed"]'),
  ).toContainText('漏检')

  const missedBox = page.getByTestId('missed-answer-box')
  await expect(missedBox).toHaveCount(1)
  expect(
    await missedBox.evaluate(
      (element) => getComputedStyle(element).borderTopStyle,
    ),
  ).toBe('dashed')
  await expect(page.getByTestId('sample-missed-g2')).toContainText(
    'AI 漏掉了：锥桶',
  )

  const { stageBox, target, groupBox } = await targetAndCardBoxes(page)
  expect(
    overlaps(groupBox, target),
    '知识点卡片不应压住锥桶的标准答案框',
  ).toBe(false)
  expect(groupBox.x).toBeGreaterThanOrEqual(stageBox.x - 1)
  expect(groupBox.y).toBeGreaterThanOrEqual(stageBox.y - 1)
  expect(groupBox.x + groupBox.width).toBeLessThanOrEqual(
    stageBox.x + stageBox.width + 1,
  )
  expect(groupBox.y + groupBox.height).toBeLessThanOrEqual(
    stageBox.y + stageBox.height + 1,
  )

  const aiErrorSwitch = page.getByRole('switch', { name: '显示 AI 的错误' })
  await expect(aiErrorSwitch).toHaveAttribute('aria-checked', 'true')
  await aiErrorSwitch.click()
  await expect(page.getByTestId('sample-error-layer')).toHaveCount(0)
  await expect(page.getByTestId('knowledge-card-layer')).toHaveCount(0)
  await expect(page.getByTestId('missed-answer-box')).toHaveCount(0)
  await expect(page.getByTestId('sample-missed-g2')).toHaveCount(0)
  await aiErrorSwitch.click()
  await expect(page.getByTestId('sample-error-layer')).toHaveAttribute(
    'data-error-count',
    '1',
  )

  await coneCard.getByTestId('knowledge-card-toggle').click()
  await expect(coneCard).toHaveAttribute('data-expanded', 'true')
  await expect(coneCard).toContainText('YOLO11n 用 COCO 数据集训练')
  await expect(coneCard.getByTestId('knowledge-card-learn-link')).toBeVisible()

  const missedPill = page.locator(
    '[data-testid="knowledge-card-pill"][data-card-id="missed"]',
  )
  await missedPill.click()
  await expect(
    page.locator('[data-testid="knowledge-card"][data-expanded="true"]'),
  ).toHaveCount(1)
  await expect(
    page.locator('[data-testid="knowledge-card"][data-card-id="missed"]'),
  ).toHaveAttribute('data-expanded', 'true')

  const unknownPill = page.locator(
    '[data-testid="knowledge-card-pill"][data-card-id="unknown-class"]',
  )
  await unknownPill.click()
  const openedUnknown = page.locator(
    '[data-testid="knowledge-card"][data-card-id="unknown-class"][data-expanded="true"]',
  )
  await expect(openedUnknown).toHaveCount(1)
  await openedUnknown.getByTestId('knowledge-card-learn-link').click()
  await expect(page).toHaveURL(/\/learn#errors$/)
  await expect(page.locator('#errors')).toBeVisible()

  expect(signals.apiRequests).toEqual([])
  expect(signals.pageErrors).toEqual([])
  expect(signals.consoleErrors).toEqual([])
})

test('R5A 卡片可关闭，展开任何一张时其他卡片都收成胶囊', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await loadSample(page)

  const focused = page.locator(
    '[data-testid="knowledge-card"][data-card-id="unknown-class"]',
  )
  await focused.getByTestId('knowledge-card-toggle').click()
  await expect(
    page.locator('[data-testid="knowledge-card"][data-expanded="true"]'),
  ).toHaveCount(1)

  await page
    .locator('[data-testid="knowledge-card-pill"][data-card-id="missed"]')
    .click()
  await expect(
    page.locator('[data-testid="knowledge-card"][data-expanded="true"]'),
  ).toHaveCount(1)
  await expect(
    page.locator('[data-testid="knowledge-card"][data-card-id="missed"]'),
  ).toHaveAttribute('data-expanded', 'true')
  await expect(
    page.locator('[data-testid="knowledge-card-pill"][data-card-id="unknown-class"]'),
  ).toBeVisible()

  await page
    .locator('[data-testid="knowledge-card"][data-card-id="missed"]')
    .getByTestId('knowledge-card-close')
    .click()
  await expect(
    page.locator('[data-testid="knowledge-card"][data-card-id="missed"]'),
  ).toHaveCount(0)
  const refocused = page.locator(
    '[data-testid="knowledge-card"][data-card-id="unknown-class"]',
  )
  await expect(refocused).toHaveAttribute('data-expanded', 'false')
  await refocused.getByTestId('knowledge-card-close').click()
  await expect(page.getByTestId('knowledge-card-layer')).toHaveCount(0)
})

test('R5A 上传图片：每种“我觉得 AI 错了”显示对应卡片和说明', async ({ page }) => {
  const signals = watchSignals(page)
  await page.setViewportSize({ width: 1366, height: 768 })
  await prepareUploadCorrection(page)

  await expect(page.getByTestId('sample-error-layer')).toHaveCount(0)
  await expect(page.getByTestId('report-ai-wrong-d1')).toContainText(
    '我觉得 AI 错了',
  )
  await expect(page.getByTestId('report-ai-missed')).toContainText(
    'AI 漏掉了东西',
  )

  await page.getByTestId('report-ai-wrong-d1').click()
  await expect(page.getByTestId('correction-picker')).toContainText('框错了')
  await expect(page.getByTestId('correction-picker')).toContainText('漏框了')
  await expect(page.getByTestId('correction-picker')).toContainText('占用判断错了')

  await page.getByTestId('correction-choice-occupancy').click()
  const panel = page.getByTestId('correction-cards-panel')
  await expect(panel).toHaveAttribute(
    'data-card-ids',
    'ground-point,polygon',
  )
  await expect(page.getByTestId('correction-disclaimer')).toHaveText(
    '上传的图片没有标准答案，网站无法自动判断对错。下面这些知识点可以帮你分析原因。',
  )
  await expect(panel).toContainText('接地点与透视')
  await expect(panel).toContainText('盲道区域标注')
  await expect(panel.getByTestId('knowledge-card')).toHaveCount(1)
  await expect(panel.getByTestId('knowledge-card-pill')).toHaveCount(1)

  await panel
    .locator('[data-testid="knowledge-card-pill"][data-card-id="polygon"]')
    .click()
  await expect(
    panel.locator('[data-testid="knowledge-card"][data-expanded="true"]'),
  ).toHaveCount(1)
  await expect(
    panel.locator('[data-testid="knowledge-card"][data-card-id="polygon"]'),
  ).toHaveAttribute('data-expanded', 'true')

  await page.getByRole('button', { name: '换一种判断' }).click()
  await page.getByTestId('correction-choice-box').click()
  await expect(panel).toHaveAttribute(
    'data-card-ids',
    'iou,false-positive,class',
  )
  await expect(panel.getByText('IoU 与框的定位偏差')).toBeVisible()
  await expect(panel.getByText('误检', { exact: true })).toBeVisible()
  await expect(panel.getByText('类别', { exact: true })).toBeVisible()

  await page.getByTestId('correction-panel-close').click()
  await expect(panel).toHaveCount(0)
  await page.getByTestId('report-ai-missed').click()
  await page.getByTestId('correction-choice-missed').click()
  await expect(panel).toHaveAttribute(
    'data-card-ids',
    'missed,unknown-class,confidence',
  )
  await expect(panel.getByText('漏检', { exact: true })).toBeVisible()
  await expect(panel.getByText('模型不认识的物体')).toBeVisible()
  await expect(panel.getByText('置信度与阈值')).toBeVisible()

  expect(signals.pageErrors).toEqual([])
  expect(signals.consoleErrors).toEqual([])
})

test('R5A 两种分辨率卡片不挡目标，窗口缩放后位置重算', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await loadSample(page)
  const first = await targetAndCardBoxes(page)
  expect(overlaps(first.groupBox, first.target)).toBe(false)

  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.waitForTimeout(500)
  await expect(page.getByTestId('knowledge-card-group')).toBeVisible()
  const second = await targetAndCardBoxes(page)
  expect(overlaps(second.groupBox, second.target)).toBe(false)
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true)
  expect(
    second.groupBox.x !== first.groupBox.x || second.groupBox.y !== first.groupBox.y,
  ).toBe(true)
})

test('R5A 预设示例回归：阈值、画廊和盲道拖动后卡片正常内嵌或安全停靠', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await loadSample(page)

  await setThreshold(page, 0.4)
  await expect(page.getByTestId('sample-error-layer')).toHaveAttribute(
    'data-error-count',
    '1',
  )
  await setThreshold(page, 0.25)

  await page.getByTestId('open-sample-gallery').click()
  await expect(page.getByTestId('sample-card-sample-02')).toBeVisible()
  await page.getByTestId('sample-card-sample-02').click()
  await expect(page.getByTestId('detect-stage')).toHaveAttribute(
    'data-sample-id',
    'sample-02',
  )
  await closeNotice(page)
  await expect(page.getByTestId('sample-error-layer')).toHaveAttribute(
    'data-error-count',
    '2',
  )
  await expect(page.getByTestId('knowledge-card-group')).toHaveCount(2)

  await page.getByTestId('region-chip-1').click()
  const raw = await page
    .getByTestId('detect-stage')
    .getAttribute('data-image-rect')
  const stageBox = await page.getByTestId('detect-stage').boundingBox()
  if (!raw || !stageBox) {
    throw new Error('找不到画布')
  }
  const [offsetX, offsetY, width, height] = raw.split(',').map(Number)
  const fromX = stageBox.x + offsetX + (620 / 1600) * width
  const fromY = stageBox.y + offsetY + (690 / 1200) * height
  await page.mouse.move(fromX, fromY)
  await page.mouse.down()
  await page.mouse.move(fromX + 10, fromY, { steps: 8 })
  await page.mouse.up()

  await expect(page.getByTestId('target-item-d1')).toContainText('需人工复核')
  const viewport = page.viewportSize()
  if (!viewport) {
    throw new Error('拿不到当前视口尺寸')
  }
  // R5A-fix3 起，画布内放不下的卡片可以进入左侧停靠区；普通内嵌组仍在
  // 画布内，停靠组只要完整留在视口内即可，不能要求它被裁进画布。
  for (const group of await page
    .getByTestId('knowledge-card-group')
    .evaluateAll((elements) =>
      elements.map((element) => ({
        fallback: element.getAttribute('data-card-fallback') === 'true',
        box: element.getBoundingClientRect().toJSON(),
      })),
    )) {
    if (group.fallback) {
      expect(group.box.left).toBeGreaterThanOrEqual(0)
      expect(group.box.top).toBeGreaterThanOrEqual(0)
      expect(group.box.right).toBeLessThanOrEqual(viewport.width)
      expect(group.box.bottom).toBeLessThanOrEqual(viewport.height)
    } else {
      expect(group.box.left).toBeGreaterThanOrEqual(stageBox.x - 1)
      expect(group.box.top).toBeGreaterThanOrEqual(stageBox.y - 1)
      expect(group.box.right).toBeLessThanOrEqual(
        stageBox.x + stageBox.width + 1,
      )
      expect(group.box.bottom).toBeLessThanOrEqual(
        stageBox.y + stageBox.height + 1,
      )
    }
  }
})
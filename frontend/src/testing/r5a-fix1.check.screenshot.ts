// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-24，R5A-fix1；修改：R5A-fix2 2026-11-24
// R5A-fix1 浏览器自查：合法大目标下卡片采用左下停靠后备布局，
// 两分辨率均完整可见、不压目标、可用鼠标展开，并保留正常示例的内嵌定位。
import { expect, test, type Page } from '@playwright/test'

import { closeNotice } from './r3bHelpers'
import { boxesOverlap, loadLargeTargetSample } from './r5aFix1Helpers'

async function loadNormalSample(page: Page) {
  await page.goto('/detect?sample=sample-01', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('detect-stage')).toHaveAttribute(
    'data-sample-id',
    'sample-01',
  )
  await expect(page.getByTestId('knowledge-card-group')).toBeVisible()
  await closeNotice(page)
}

test('R5A-fix1 合法大目标：卡片停靠、完整可见、不压目标、鼠标可展开', async ({
  page,
}) => {
  for (const viewport of [
    { width: 1366, height: 768 },
    { width: 1920, height: 1080 },
  ]) {
    await page.setViewportSize(viewport)
    await loadLargeTargetSample(page)

    const group = page.getByTestId('knowledge-card-group')
    const card = group.getByTestId('knowledge-card')
    const target = page.getByTestId('missed-answer-box')
    const note = page.getByTestId('knowledge-card-fallback-note')
    await expect(group).toHaveAttribute('data-card-dock', 'left-rail')

    const [groupBox, cardBox, targetBox] = await Promise.all([
      group.boundingBox(),
      card.boundingBox(),
      target.boundingBox(),
    ])
    if (!groupBox || !cardBox || !targetBox) {
      throw new Error('找不到卡片或目标框的位置')
    }

    expect(groupBox.x).toBeGreaterThanOrEqual(0)
    expect(groupBox.y).toBeGreaterThanOrEqual(0)
    expect(groupBox.x + groupBox.width).toBeLessThanOrEqual(viewport.width)
    expect(groupBox.y + groupBox.height).toBeLessThanOrEqual(viewport.height)
    expect(boxesOverlap(cardBox, targetBox)).toBe(false)
    expect(boxesOverlap(groupBox, targetBox)).toBe(false)
    await expect(note).toContainText('画布空间不足')

    const toggle = card.getByTestId('knowledge-card-toggle')
    const toggleBox = await toggle.boundingBox()
    if (!toggleBox) {
      throw new Error('找不到展开按钮')
    }
    const hitTag = await page.evaluate(
      ({ x, y }) => document.elementFromPoint(x, y)?.closest('button')?.textContent,
      { x: toggleBox.x + toggleBox.width / 2, y: toggleBox.y + toggleBox.height / 2 },
    )
    expect(hitTag).toContain('展开原理')

    await toggle.click()
    const expanded = page.locator(
      '[data-testid="knowledge-card"][data-card-id="unknown-class"][data-expanded="true"]',
    )
    await expect(expanded).toHaveCount(1)
    await expect(expanded).toContainText('YOLO11n 用 COCO 数据集训练')
    await expect(expanded.getByTestId('knowledge-card-learn-link')).toBeVisible()

    const expandedBox = await expanded.boundingBox()
    if (!expandedBox) {
      throw new Error('找不到展开后的卡片')
    }
    expect(expandedBox.x).toBeGreaterThanOrEqual(0)
    expect(expandedBox.y).toBeGreaterThanOrEqual(0)
    expect(expandedBox.x + expandedBox.width).toBeLessThanOrEqual(viewport.width)
    expect(expandedBox.y + expandedBox.height).toBeLessThanOrEqual(viewport.height)
    expect(boxesOverlap(expandedBox, targetBox)).toBe(false)

    await page
      .locator('[data-testid="knowledge-card-pill"][data-card-id="missed"]')
      .click()
    await expect(
      page.locator('[data-testid="knowledge-card"][data-expanded="true"]'),
    ).toHaveCount(1)
  }
})

test('R5A-fix1 普通示例仍使用画布内自动定位，不受大框后备布局影响', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await loadNormalSample(page)
  const group = page.getByTestId('knowledge-card-group')
  await expect(group).toHaveAttribute('data-card-fallback', 'false')
  await expect(page.getByTestId('knowledge-card-fallback-note')).toHaveCount(0)

  const stageBox = await page.getByTestId('detect-stage').boundingBox()
  const groupBox = await group.boundingBox()
  if (!stageBox || !groupBox) {
    throw new Error('找不到画布或卡片位置')
  }
  expect(groupBox.x).toBeGreaterThanOrEqual(stageBox.x - 1)
  expect(groupBox.y).toBeGreaterThanOrEqual(stageBox.y - 1)
  expect(groupBox.x + groupBox.width).toBeLessThanOrEqual(
    stageBox.x + stageBox.width + 1,
  )
  expect(groupBox.y + groupBox.height).toBeLessThanOrEqual(
    stageBox.y + stageBox.height + 1,
  )
})
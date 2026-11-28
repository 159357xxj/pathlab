// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R6B-fix1
// R6B-fix1 浏览器自查：①两个同类型案例的知识点卡片只展开被点的那一张（临时模拟响应）；
// ②IoU 主画板与估计题画板的颜色都来自 config/canvas.ts 的集中配色，画面与修复前一致。
// 全程只读本地示例，不启动后端，不改真实示例文件。
import { expect, test } from '@playwright/test'

import { IOU_BOARD_COLORS } from '../config/canvas'
import { expectNoBlockingSignals, watchSignals } from './r6aHelpers'
import { loadLearnAt } from './r6bHelpers'
import { mockSameTypeCase } from './r6bFix1Helpers'

test('同类案例：知识点卡片只展开被点的那一张，任一时刻详情最多 1 张', async ({
  page,
}) => {
  const signals = watchSignals(page)
  await page.setViewportSize({ width: 1366, height: 768 })

  // 临时模拟：sample-01 与临时的 sample-03 同为 unknown_class。
  const { firstCaseId, secondCaseId, cardId } = await mockSameTypeCase(page)
  await loadLearnAt(page, 'errors')

  const list = page.getByTestId('error-case-list')
  await expect(list).toBeVisible()
  await expect(list.locator('li')).toHaveCount(3)
  await expect(page.getByTestId(`error-case-${firstCaseId}`)).toHaveAttribute(
    'data-error-case',
    'unknown_class',
  )
  await expect(page.getByTestId(`error-case-${secondCaseId}`)).toHaveAttribute(
    'data-error-case',
    'unknown_class',
  )
  // 两个案例共用同一张知识点卡片，但入口各自独立。
  const firstToggle = page.getByTestId(
    `error-case-card-toggle-${firstCaseId}-${cardId}`,
  )
  const secondToggle = page.getByTestId(
    `error-case-card-toggle-${secondCaseId}-${cardId}`,
  )
  await expect(firstToggle).toHaveCount(1)
  await expect(secondToggle).toHaveCount(1)
  await expect(page.getByTestId('error-type-unknown_class')).toContainText(
    '2 个案例',
  )

  const details = page.locator('[data-testid^="error-case-card-detail-"]')
  await expect(details).toHaveCount(0)

  // 点第一个：只出现它自己的详情。
  await firstToggle.click()
  await expect(details).toHaveCount(1)
  await expect(
    page.getByTestId(`error-case-card-detail-${firstCaseId}-${cardId}`),
  ).toBeVisible()
  await expect(firstToggle).toHaveAttribute('aria-expanded', 'true')
  await expect(secondToggle).toHaveAttribute('aria-expanded', 'false')

  // 点第二个：第一个自动收起，detail 总数仍是 1。
  await secondToggle.click()
  await expect(details).toHaveCount(1)
  await expect(
    page.getByTestId(`error-case-card-detail-${secondCaseId}-${cardId}`),
  ).toBeVisible()
  await expect(firstToggle).toHaveAttribute('aria-expanded', 'false')
  await expect(secondToggle).toHaveAttribute('aria-expanded', 'true')

  // 再点第二个：收起，详情为 0。
  await secondToggle.click()
  await expect(details).toHaveCount(0)
  await expect(secondToggle).toHaveAttribute('aria-expanded', 'false')

  // 换一个不同类型的案例（sample-02 的误检）也能单独展开。
  await page.getByTestId('error-case-card-toggle-sample-02-false-positive').click()
  await expect(details).toHaveCount(1)

  expectNoBlockingSignals(signals)
})

test('IoU 两块画板的颜色都来自集中配色，与修复前一致', async ({ page }) => {
  const signals = watchSignals(page)
  await page.setViewportSize({ width: 1366, height: 768 })
  await loadLearnAt(page, 'iou')

  // 主画板背景、A 标签、B 框填充、交集与并集填充都取集中配置里的值。
  const fills = await page.evaluate(() => {
    const svg = document.querySelector('[data-testid="iou-board"] svg')
    const background = svg?.querySelector('rect')
    const label = svg?.querySelector('text')
    const boxB = document.querySelector('[data-testid="iou-box-b"]')
    const intersection = document.querySelector('[data-testid="iou-intersection"]')
    const union = svg?.querySelector('path[stroke="#5B616E"]')
    return {
      background: background?.getAttribute('fill') ?? null,
      label: label?.getAttribute('fill') ?? null,
      boxB: boxB?.getAttribute('fill') ?? null,
      intersection: intersection?.getAttribute('fill') ?? null,
      union: union?.getAttribute('stroke') ?? null,
    }
  })
  expect(fills.background).toBe(IOU_BOARD_COLORS.boardBackground)
  expect(fills.label).toBe(IOU_BOARD_COLORS.boxALabel)
  expect(fills.boxB).toBe(IOU_BOARD_COLORS.boxBFill)
  expect(fills.intersection).toBe(IOU_BOARD_COLORS.intersectionFill)
  expect(fills.union).toBe(IOU_BOARD_COLORS.union)

  // 估计题画板复用同一份背景色。
  const previewFill = await page
    .locator('[data-testid="iou-challenge-preview"] rect')
    .first()
    .getAttribute('fill')
  expect(previewFill).toBe(IOU_BOARD_COLORS.boardBackground)

  // 修复没有改变交互：初始 0.46，拖动后超过 0.5。
  await expect(page.getByTestId('iou-value')).toHaveText('0.46')
  const board = page.getByTestId('iou-board')
  await board.scrollIntoViewIfNeeded()
  const rect = await board.boundingBox()
  if (!rect) {
    throw new Error('找不到 IoU 画板。')
  }
  const toPage = (x: number, y: number) => ({
    x: rect.x + (x / 640) * rect.width,
    y: rect.y + (y / 400) * rect.height,
  })
  const start = toPage(285, 240)
  const end = toPage(255, 220)
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(end.x, end.y, { steps: 12 })
  await page.mouse.up()
  await expect.poll(async () => Number(await page.getByTestId('iou-value').innerText()))
    .toBeGreaterThan(0.5)

  expectNoBlockingSignals(signals)
})
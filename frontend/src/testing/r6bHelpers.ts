// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-26，R6B
// R6B 自查与截图共用的小工具：把画板单位换算成页面坐标，再用真实鼠标操作。
import { expect, type Page } from '@playwright/test'

export const IOU_BOARD_WIDTH = 640
export const IOU_BOARD_HEIGHT = 400

/** 打开教学页并等到示例图片就位（教学页会自动载入 featured 示例）。 */
export async function loadLearnAt(page: Page, hash: string) {
  await page.goto(`/learn#${hash}`, { waitUntil: 'networkidle' })
  await expect(page.getByTestId('learn-case-banner')).toBeVisible()
  await expect(page.getByTestId('learn-image-meta')).toContainText('sample-01.jpg')
  await page.waitForTimeout(300)
}

export async function readIou(page: Page): Promise<number> {
  const text = await page.getByTestId('iou-value').innerText()
  return Number(text)
}

/** 画板单位 → 页面坐标。画板是 640×400，按实际显示尺寸等比换算。 */
export async function boardPoint(
  page: Page,
  point: { x: number; y: number },
): Promise<{ x: number; y: number }> {
  const board = page.getByTestId('iou-board')
  await board.scrollIntoViewIfNeeded()
  const box = await board.boundingBox()
  if (!box) {
    throw new Error('找不到 IoU 画板。')
  }
  return {
    x: box.x + (point.x / IOU_BOARD_WIDTH) * box.width,
    y: box.y + (point.y / IOU_BOARD_HEIGHT) * box.height,
  }
}

/** 用真实鼠标从画板上的一个点拖到另一个点。 */
export async function dragOnBoard(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
) {
  const start = await boardPoint(page, from)
  const end = await boardPoint(page, to)
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(end.x, end.y, { steps: 14 })
  await page.mouse.up()
  await page.waitForTimeout(80)
}

/**
 * 把某个元素滚到吸顶导航下方（默认留 96px），截图时标题不会被导航挡住。
 * scrollIntoViewIfNeeded 只会“刚好露出”，标题常常被压住，所以这里自己算位置。
 */
export async function scrollToTestId(page: Page, testId: string, offset = 96) {
  await page.evaluate(
    ([id, top]) => {
      const element = document.querySelector(`[data-testid="${id}"]`)
      if (!element) {
        return
      }
      const target = element.getBoundingClientRect().top + window.scrollY - top
      window.scrollTo({ top: Math.max(0, target), behavior: 'instant' })
    },
    [testId, offset] as const,
  )
  await page.waitForTimeout(220)
}
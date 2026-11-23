// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-23，R4B
import { expect, type Page } from '@playwright/test'

import { FRONTEND_ROOT } from './r3bHelpers'

export const AUTHOR_IMAGE = `${FRONTEND_ROOT}/public/samples/sample-01.jpg`

export const AUTHOR_POLYGON = [
  { x: 500 / 1600, y: 1190 / 1200 },
  { x: 930 / 1600, y: 1190 / 1200 },
  { x: 820 / 1600, y: 690 / 1200 },
  { x: 620 / 1600, y: 690 / 1200 },
]

export async function authorImagePoint(
  page: Page,
  x: number,
  y: number,
): Promise<{ x: number; y: number }> {
  const stage = page.getByTestId('author-stage')
  const stageBox = await stage.boundingBox()
  const raw = await stage.getAttribute('data-image-rect')
  if (!stageBox || !raw) {
    throw new Error('找不到作者画布或图片显示矩形')
  }
  const [offsetX, offsetY, width, height] = raw.split(',').map(Number)
  return {
    x: stageBox.x + offsetX + width * x,
    y: stageBox.y + offsetY + height * y,
  }
}

export async function centerAuthorStage(page: Page) {
  await page
    .getByTestId('author-stage')
    .evaluate((element) =>
      element.scrollIntoView({ block: 'center', behavior: 'instant' }),
    )
  await page.waitForTimeout(200)
}

export async function uploadAuthorImage(page: Page) {
  await page
    .getByTestId('author-image-input')
    .setInputFiles(AUTHOR_IMAGE)
  await expect(page.getByTestId('author-stage')).toHaveAttribute(
    'data-image-ready',
    'true',
  )
  await expect(page.getByTestId('author-photo-name')).toContainText('sample-01.jpg')
}

export async function drawAuthorPolygon(
  page: Page,
  points: ReadonlyArray<{ x: number; y: number }> = AUTHOR_POLYGON,
) {
  await page.getByTestId('author-draw').click()
  await expect(page.getByTestId('author-draw-hint')).toBeVisible()
  await page
    .getByTestId('author-stage')
    .evaluate((element) =>
      element.scrollIntoView({ block: 'center', behavior: 'instant' }),
    )
  await page.waitForTimeout(200)
  for (const point of points) {
    const screen = await authorImagePoint(page, point.x, point.y)
    await page.mouse.click(screen.x, screen.y)
    await page.waitForTimeout(90)
  }
  const first = await authorImagePoint(page, points[0].x, points[0].y)
  await page.mouse.click(first.x, first.y)
  await expect(page.getByTestId('author-polygon-count')).toHaveText(
    '盲道 1 个',
  )
}

export async function runAuthorDetection(page: Page) {
  await page.getByTestId('author-detect').click()
  // 暖机后的推理可能很快结束，不能把“加载遮罩一定出现”当成固定前提。
  await expect(page.getByTestId('author-detect')).toContainText(
    '重新运行检测',
    { timeout: 30_000 },
  )
  await expect(page.getByTestId('author-detecting-overlay')).toHaveCount(0, {
    timeout: 30_000,
  })
}

export async function dragGroundTruthHandle(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
) {
  const start = await authorImagePoint(page, from.x, from.y)
  const end = await authorImagePoint(page, to.x, to.y)
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(end.x, end.y, { steps: 16 })
  await page.mouse.up()
}

export async function createGroundTruthByDrag(
  page: Page,
  start: { x: number; y: number },
  end: { x: number; y: number },
) {
  const from = await authorImagePoint(page, start.x, start.y)
  const to = await authorImagePoint(page, end.x, end.y)
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 16 })
  await page.mouse.up()
}

export async function fillAuthorForm(page: Page) {
  await page.getByTestId('author-title').fill('锥桶挡在盲道中间')
  await page
    .getByTestId('author-description')
    .fill('自行车被正确检出；锥桶不在 COCO 80 类里，需要人工补框。')
  await page.getByTestId('author-error-case').selectOption('unknown_class')
  await page
    .getByTestId('author-error-explanation')
    .fill('锥桶不在 COCO 80 类里，模型没有这个概念，所以只能靠人工补框。')
}

export async function closeAuthorNotice(page: Page) {
  const close = page.getByRole('button', { name: '关闭提示' })
  if ((await close.count()) > 0) {
    await close.first().click()
    await page.waitForTimeout(100)
  }
}
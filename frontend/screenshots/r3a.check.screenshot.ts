// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R3A
// R3A 交互自查：EXIF 方向、上传校验、绘制、阻止自交、Esc、撤销与清除。
import path from 'node:path'

import { expect, test, type Page } from '@playwright/test'

const SAMPLE_IMAGE = path.resolve(
  process.cwd(),
  '..',
  'data',
  'raw_photos',
  '04_Blindengeleidestrook.jpg',
)
const EXIF_FIXTURE = path.resolve(
  process.cwd(),
  'src',
  'lib',
  '__fixtures__',
  'exif-orientation-6.jpg',
)

async function uploadSample(page: Page) {
  await page.locator('input[type="file"]').setInputFiles(SAMPLE_IMAGE)
  await expect(page.getByTestId('detect-stage')).toHaveAttribute('data-image-ready', 'true')
}

async function drawPolygon(
  page: Page,
  points: Array<{ x: number; y: number }>,
): Promise<void> {
  for (const point of points) {
    await page.mouse.click(point.x, point.y)
    await page.waitForTimeout(30)
  }
  await page.mouse.click(points[0].x, points[0].y)
  await page.waitForTimeout(100)
}

async function drawPolygonByDoubleClick(
  page: Page,
  points: Array<{ x: number; y: number }>,
): Promise<void> {
  for (const point of points.slice(0, -1)) {
    await page.mouse.click(point.x, point.y)
    await page.waitForTimeout(30)
  }
  const last = points[points.length - 1]
  await page.mouse.dblclick(last.x, last.y, { delay: 40 })
  await page.waitForTimeout(120)
}

test.describe('PathLab R3A 交互自查', () => {
  test('EXIF Orientation=6 的测试图上传后显示为 600×800', async ({ page }) => {
    await page.goto('/detect', { waitUntil: 'networkidle' })
    await page.locator('input[type="file"]').setInputFiles(EXIF_FIXTURE)
    await expect(page.getByTestId('detect-stage')).toHaveAttribute('data-image-ready', 'true')
    await expect(page.getByText('600 × 800')).toBeVisible()

    const size = await page.evaluate(async () => {
      const response = await fetch('/src/lib/__fixtures__/exif-orientation-6.jpg')
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const image = new Image()
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve()
        image.onerror = () => reject(new Error('fixture load failed'))
        image.src = url
      })
      const result = { width: image.naturalWidth, height: image.naturalHeight }
      URL.revokeObjectURL(url)
      return result
    })
    expect(size).toEqual({ width: 600, height: 800 })
  })

  test('首页、说明页、导航和后端状态点正常', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' })
    await expect(page.getByRole('heading', { level: 1 })).toContainText('看见盲道上的问题')
    await expect(page.getByRole('link', { name: '盲道检测' })).toBeVisible()
    await expect(page.getByRole('link', { name: '原理教学' })).toBeVisible()
    await expect(page.getByRole('link', { name: '网站说明' })).toBeVisible()
    await expect(page.getByText('检测服务在线')).toBeVisible({ timeout: 10_000 })

    await page.getByRole('link', { name: '网站说明' }).click()
    await expect(page).toHaveURL(/\/about$/)
    await expect(page.getByRole('heading', { name: '网站说明' })).toBeVisible()
    await expect(
      page.locator('footer').getByText('检测结果仅用于教学与辅助分析，不代表盲道安全可通行。'),
    ).toBeVisible()
  })

  test('上传校验、绘制、阻止自交、Esc、撤销和清除', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.goto('/detect', { waitUntil: 'networkidle' })

    await expect(page.getByRole('button', { name: '选择示例' }).first()).toBeDisabled()
    await expect(page.getByText('R4A 提供').first()).toBeVisible()
    await expect(page.getByTestId('start-detect')).toBeDisabled()
    await expect(page.getByText('检测功能将在 R3B 提供')).toBeVisible()

    await page.locator('input[type="file"]').setInputFiles({
      name: 'not-an-image.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('hello pathlab'),
    })
    await expect(page.getByRole('alert').getByText('图片格式不支持，请选择 JPG 或 PNG 文件。')).toBeVisible()
    await page.getByRole('button', { name: '关闭提示' }).click()

    await page.locator('input[type="file"]').setInputFiles({
      name: 'too-big.jpg',
      mimeType: 'image/jpeg',
      buffer: Buffer.alloc(10 * 1024 * 1024 + 1),
    })
    await expect(page.getByRole('alert').getByText('图片超过 10MB，请压缩到 10MB 以内再上传。')).toBeVisible()
    await page.getByRole('button', { name: '关闭提示' }).click()

    await uploadSample(page)
    await expect(page.getByText('图片已载入')).toBeVisible()

    const blindPathSwitch = page.getByRole('switch', { name: '盲道区域' })
    await expect(blindPathSwitch).toHaveAttribute('aria-checked', 'true')
    await blindPathSwitch.click()
    await expect(blindPathSwitch).toHaveAttribute('aria-checked', 'false')
    await blindPathSwitch.click()
    await expect(blindPathSwitch).toHaveAttribute('aria-checked', 'true')

    const stage = page.getByTestId('detect-stage')
    const box = await stage.boundingBox()
    if (!box) {
      throw new Error('找不到画布')
    }
    const point = (x: number, y: number) => ({
      x: box.x + box.width * x,
      y: box.y + box.height * y,
    })

    await page.getByRole('button', { name: '画盲道' }).click()
    await expect(page.getByTestId('draw-hint')).toBeVisible()
    const firstPolygon = [
      point(0.45, 0.55),
      point(0.55, 0.55),
      point(0.55, 0.75),
      point(0.45, 0.75),
    ]
    await drawPolygon(page, firstPolygon)
    await expect(page.getByTestId('polygon-count')).toHaveText('1 个')
    await expect(page.getByRole('button', { name: '删除选中' })).toBeEnabled()

    await page.mouse.click(box.x + 6, box.y + 6)
    await expect(page.getByRole('button', { name: '删除选中' })).toBeDisabled()
    await page.mouse.click(point(0.5, 0.65).x, point(0.5, 0.65).y)
    await expect(page.getByRole('button', { name: '删除选中' })).toBeEnabled()

    await page.mouse.move(firstPolygon[0].x, firstPolygon[0].y)
    await page.mouse.down()
    await page.mouse.move(firstPolygon[1].x + 25, firstPolygon[1].y + 20, { steps: 14 })
    await page.mouse.up()
    await expect(page.getByRole('alert').getByText('盲道区域的边线不能交叉')).toBeVisible()
    await expect(page.getByTestId('polygon-count')).toHaveText('1 个')
    await page.getByRole('button', { name: '关闭提示' }).click()

    await page.getByRole('button', { name: '画盲道' }).click()
    await page.mouse.click(point(0.43, 0.2).x, point(0.43, 0.2).y)
    await page.mouse.click(point(0.52, 0.2).x, point(0.52, 0.2).y)
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('draw-hint')).toHaveCount(0)
    await expect(page.getByTestId('polygon-count')).toHaveText('1 个')
    await expect(page.getByText('已取消这一笔')).toBeVisible()

    await page.getByRole('button', { name: '画盲道' }).click()
    await drawPolygonByDoubleClick(page, [
      point(0.46, 0.18),
      point(0.56, 0.18),
      point(0.57, 0.36),
      point(0.46, 0.36),
    ])
    await expect(page.getByTestId('polygon-count')).toHaveText('2 个')

    await page.getByRole('button', { name: '撤销' }).click()
    await expect(page.getByTestId('polygon-count')).toHaveText('1 个')

    await page.getByRole('button', { name: '画盲道' }).click()
    await drawPolygon(page, [
      point(0.46, 0.18),
      point(0.56, 0.18),
      point(0.57, 0.36),
      point(0.46, 0.36),
    ])
    await expect(page.getByTestId('polygon-count')).toHaveText('2 个')
    await expect(page.getByRole('button', { name: '删除选中' })).toBeEnabled()
    await page.getByRole('button', { name: '删除选中' }).click()
    await expect(page.getByTestId('polygon-count')).toHaveText('1 个')

    await page.getByRole('button', { name: '清除' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.getByRole('button', { name: '确认清除' }).click()
    await expect(page.getByTestId('polygon-count')).toHaveText('0 个')

    await page.setViewportSize({ width: 1024, height: 720 })
    await page.setViewportSize({ width: 1366, height: 768 })
    await expect(stage).toHaveAttribute('data-image-ready', 'true')
    await expect(page.getByRole('heading', { name: '盲道检测' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
      true,
    )
  })
})

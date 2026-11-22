// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-22，R3B
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, type Page } from '@playwright/test'

const HERE = path.dirname(fileURLToPath(import.meta.url))
export const FRONTEND_ROOT = path.resolve(HERE, '..', '..')
export const PROJECT_ROOT = path.resolve(FRONTEND_ROOT, '..')

export const SAMPLE_IMAGE = path.join(
  PROJECT_ROOT,
  'data',
  'raw_photos',
  "09_Northbound platform of CPL Xi'erqi Station (20190912125902).jpg",
)
export const EMPTY_IMAGE = path.join(
  PROJECT_ROOT,
  'data',
  'raw_photos',
  '06_Truncated domes.jpg',
)
export const EXIF_FIXTURE = path.join(
  FRONTEND_ROOT,
  'src',
  'lib',
  '__fixtures__',
  'exif-orientation-6.jpg',
)

/** 覆盖画面右侧盲道、同时压到两个行人的检测框。 */
export const TEST_POLYGON = [
  { x: 0.78, y: 0.55 },
  { x: 0.91, y: 0.55 },
  { x: 0.96, y: 0.99 },
  { x: 0.67, y: 0.99 },
]

export async function uploadImage(page: Page, filePath: string) {
  await page.locator('input[type="file"]').setInputFiles(filePath)
  await expect(page.getByTestId('detect-stage')).toHaveAttribute('data-image-ready', 'true')
}

export async function imagePoint(page: Page, fx: number, fy: number) {
  const stage = page.getByTestId('detect-stage')
  const stageBox = await stage.boundingBox()
  const raw = await stage.getAttribute('data-image-rect')
  if (!stageBox || !raw) {
    throw new Error('找不到画布或图片显示矩形')
  }
  const [offsetX, offsetY, width, height] = raw.split(',').map(Number)
  return {
    x: stageBox.x + offsetX + width * fx,
    y: stageBox.y + offsetY + height * fy,
  }
}

export async function drawPolygon(
  page: Page,
  points: Array<{ x: number; y: number }> = TEST_POLYGON,
) {
  await page.getByRole('button', { name: '画盲道' }).click()
  await expect(page.getByTestId('draw-hint')).toBeVisible()
  for (const point of points) {
    const screen = await imagePoint(page, point.x, point.y)
    await page.mouse.click(screen.x, screen.y)
    await page.waitForTimeout(90)
  }
  const start = await imagePoint(page, points[0].x, points[0].y)
  await page.mouse.click(start.x, start.y)
  await expect(page.getByTestId('polygon-count')).toHaveText('1 个')
}

export async function startDetection(page: Page) {
  await page.getByTestId('start-detect').click()
  await expect(page.getByTestId('detecting-overlay')).toHaveCount(1)
  await expect(page.getByTestId('detecting-overlay')).toHaveCount(0, { timeout: 30_000 })
}

export async function closeNotice(page: Page) {
  const close = page.getByRole('button', { name: '关闭提示' })
  if ((await close.count()) > 0) {
    await close.first().click()
    await page.waitForTimeout(100)
  }
}

export function stamp() {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  return {
    file: `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`,
    label: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`,
  }
}

export async function addScreenshotLabel(page: Page, round: string, labelTime: string) {
  await page.evaluate(
    ([text]) => {
      document.getElementById('pathlab-screenshot-label')?.remove()
      const label = document.createElement('div')
      label.id = 'pathlab-screenshot-label'
      label.textContent = text
      label.style.cssText = [
        'position:fixed',
        'right:16px',
        'bottom:64px',
        'z-index:2147483647',
        'padding:6px 10px',
        'border-radius:6px',
        'background:rgba(31,35,40,0.62)',
        'color:#fff',
        'font:14px/1.4 "Microsoft YaHei",sans-serif',
        'pointer-events:none',
      ].join(';')
      document.body.appendChild(label)
    },
    [`PathLab · ${round} · ${labelTime}`],
  )
}

export async function setThreshold(page: Page, value: number) {
  const slider = page.getByRole('slider', { name: '置信度阈值' })
  await slider.evaluate((element, nextValue) => {
    const input = element as HTMLInputElement
    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )?.set
    setter?.call(input, String(nextValue))
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }, value)
  await expect(slider).toHaveValue(String(value))
}
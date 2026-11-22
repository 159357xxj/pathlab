// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R3A；修改：R3A-fix1 2026-11-21；修改：R3A-fix2 2026-11-22；修改：R4A 2026-11-22
// R3A 截图：空状态、上传后、画好两个盲道区域；1366×768 与 1920×1080 各一套。
// 默认输出到 docs/screenshots/R3A；用 PATHLAB_ROUND=R3A-fix1 可输出到对应的修复轮目录。
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, test, type Page } from '@playwright/test'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const FRONTEND_ROOT = path.resolve(HERE, '..', '..')
const PROJECT_ROOT = path.resolve(FRONTEND_ROOT, '..')
const ROUND = process.env.PATHLAB_ROUND ?? 'R3A'

const viewports = [
  { width: 1366, height: 768, name: '1366x768' },
  { width: 1920, height: 1080, name: '1920x1080' },
]

const SAMPLE_IMAGE = path.join(
  PROJECT_ROOT,
  'data',
  'raw_photos',
  '04_Blindengeleidestrook.jpg',
)

function stamp() {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  return {
    file: `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`,
    label: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`,
  }
}

async function addLabel(page: Page, labelTime: string) {
  await page.evaluate((labelText) => {
    document.getElementById('pathlab-screenshot-label')?.remove()
    const label = document.createElement('div')
    label.id = 'pathlab-screenshot-label'
    label.textContent = labelText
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
  }, labelTime)
}

async function screenshot(page: Page, outputDir: string, name: string, viewportName: string) {
  const closeToast = page.getByRole('button', { name: '关闭提示' })
  if ((await closeToast.count()) > 0) {
    await closeToast.first().click().catch(() => undefined)
    await page.waitForTimeout(120)
  }
  const time = stamp()
  await addLabel(page, `PathLab · ${ROUND} · ${time.label}`)
  await page.screenshot({
    path: path.join(outputDir, `${name}_${viewportName}_${time.file}.png`),
    fullPage: false,
  })
}

async function uploadSample(page: Page) {
  await page.locator('input[type="file"]').setInputFiles(SAMPLE_IMAGE)
  await expect(page.getByTestId('detect-stage')).toHaveAttribute('data-image-ready', 'true')
  await expect(page.getByTestId('polygon-count')).toHaveText('0 个')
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
  await page.waitForTimeout(80)
}

test.describe('PathLab R3A 截图', () => {
  test('1366/1920 三组状态截图', async ({ page }) => {
    const outputDir = path.join(PROJECT_ROOT, 'docs', 'screenshots', ROUND)
    await mkdir(outputDir, { recursive: true })

    for (const viewport of viewports) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height })
      await page.goto('/detect', { waitUntil: 'networkidle' })
      await expect(page.getByRole('heading', { name: '盲道检测' })).toBeVisible()
      await expect(page.getByRole('button', { name: '选择示例' }).first()).toBeEnabled()
      await screenshot(page, outputDir, 'detect_empty', viewport.name)

      await uploadSample(page)
      await screenshot(page, outputDir, 'detect_uploaded', viewport.name)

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
      await drawPolygon(page, [
        point(0.44, 0.56),
        point(0.53, 0.56),
        point(0.55, 0.72),
        point(0.56, 0.88),
        point(0.42, 0.88),
      ])
      await expect(page.getByTestId('polygon-count')).toHaveText('1 个')

      await page.getByRole('button', { name: '画盲道' }).click()
      await expect(page.getByTestId('draw-hint')).toBeVisible()
      await drawPolygon(page, [
        point(0.47, 0.16),
        point(0.57, 0.16),
        point(0.59, 0.32),
        point(0.56, 0.45),
        point(0.45, 0.45),
      ])
      await expect(page.getByTestId('polygon-count')).toHaveText('2 个')

      await page.mouse.click(box.x + 6, box.y + 6)
      await page.waitForTimeout(120)
      await screenshot(page, outputDir, 'detect_polygons', viewport.name)

      // R3A-06 证据：区域列表换行/滚动时按钮仍完整露在页脚之上
      const imagePoint = async (fx: number, fy: number) => {
        const raw = await stage.getAttribute('data-image-rect')
        const [offsetX, offsetY, width, height] = (raw ?? '0,0,0,0').split(',').map(Number)
        return {
          x: box.x + offsetX + width * fx,
          y: box.y + offsetY + height * fy,
        }
      }
      const drawSmallRegion = async (fx: number, fy: number) => {
        const corners = [
          [fx - 0.06, fy - 0.06],
          [fx + 0.06, fy - 0.06],
          [fx + 0.06, fy + 0.06],
          [fx - 0.06, fy + 0.06],
        ]
        await page.getByRole('button', { name: '画盲道' }).click()
        const start = await imagePoint(corners[0][0], corners[0][1])
        for (const [cx, cy] of corners) {
          const vertex = await imagePoint(cx, cy)
          await page.mouse.click(vertex.x, vertex.y)
          await page.waitForTimeout(120)
        }
        await page.mouse.click(start.x, start.y)
        await page.waitForTimeout(150)
      }

      const regionGrid = [
        [0.16, 0.18],
        [0.38, 0.18],
        [0.62, 0.18],
        [0.86, 0.18],
        [0.16, 0.42],
        [0.38, 0.42],
        [0.62, 0.42],
        [0.86, 0.42],
        [0.16, 0.66],
        [0.38, 0.66],
        [0.62, 0.66],
        [0.86, 0.66],
        [0.16, 0.88],
        [0.38, 0.88],
        [0.62, 0.88],
        [0.86, 0.88],
      ]
      for (const [fx, fy] of regionGrid.slice(0, 4)) {
        await drawSmallRegion(fx, fy)
      }
      await expect(page.getByTestId('polygon-count')).toHaveText('6 个')
      await page.mouse.click(box.x + 6, box.y + 6)
      await page.waitForTimeout(120)
      await screenshot(page, outputDir, 'detect_regions6', viewport.name)

      if (viewport.width === 1366) {
        for (const [fx, fy] of regionGrid.slice(6, 16)) {
          await drawSmallRegion(fx, fy)
        }
        await expect(page.getByTestId('polygon-count')).toHaveText('16 个')
        await page.mouse.click(box.x + 6, box.y + 6)
        await page.evaluate(() => {
          const list = document.querySelector('[data-testid="region-list"]')
          list?.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
        })
        await page.waitForTimeout(120)
        await screenshot(page, outputDir, 'detect_regions16', viewport.name)
      }

      // 教学页读取同一份当前案例（R3A-02 的修复证据）
      await page.getByRole('link', { name: '原理教学' }).click()
      await expect(page.getByTestId('learn-image-meta')).toBeVisible()
      await page.waitForTimeout(120)
      await screenshot(page, outputDir, 'learn_case', viewport.name)
    }
  })
})

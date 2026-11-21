// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2-fix1
// 修复轮截图：保留真实固定页脚，按视口截图，并在截图前注入时间标签。
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

import { expect, test } from '@playwright/test'

const viewports = [
  { width: 1366, height: 768, name: '1366x768' },
  { width: 1920, height: 1080, name: '1920x1080' },
]

function stamp() {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  return {
    file: `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`,
    label: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`,
  }
}

async function addLabel(page: import('@playwright/test').Page, labelTime: string) {
  await page.evaluate((labelText) => {
    const existing = document.getElementById('pathlab-screenshot-label')
    if (existing) {
      existing.remove()
    }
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

test.describe('PathLab R2-fix1 截图', () => {
  test('修复轮 1366/1920 截图', async ({ page }) => {
    const outputDir = path.resolve(process.cwd(), '..', 'docs', 'screenshots', 'R2-fix1')
    await mkdir(outputDir, { recursive: true })

    for (const viewport of viewports) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height })

      const shots: Array<{ name: string; prepare: () => Promise<void> }> = [
        {
          name: 'home',
          prepare: async () => {
            await page.goto('/', { waitUntil: 'networkidle' })
          },
        },
        {
          name: 'detect',
          prepare: async () => {
            await page.goto('/detect', { waitUntil: 'networkidle' })
          },
        },
        {
          name: 'styleguide',
          prepare: async () => {
            await page.goto('/styleguide', { waitUntil: 'networkidle' })
            await page.getByRole('heading', { name: '表单与控件' }).evaluate((element) => {
              const top = element.getBoundingClientRect().top + window.scrollY - 96
              window.scrollTo({ top, behavior: 'instant' })
            })
            await page.waitForTimeout(200)
          },
        },
        {
          name: 'practice',
          prepare: async () => {
            await page.goto('/practice', { waitUntil: 'networkidle' })
          },
        },
        {
          name: 'learn_iou',
          prepare: async () => {
            await page.goto('/practice', { waitUntil: 'networkidle' })
            await page.getByRole('link', { name: '去 IoU 量尺看看' }).click()
            await expect(page).toHaveURL(/\/learn#iou$/)
            await page.waitForTimeout(600)
          },
        },
      ]

      for (const shot of shots) {
        await shot.prepare()
        const time = stamp()
        await addLabel(page, `PathLab · R2-fix1 · ${time.label}`)
        await page.screenshot({
          path: path.join(outputDir, `${shot.name}_${viewport.name}_${time.file}.png`),
          fullPage: false,
        })
      }
    }

    await page.setViewportSize({ width: 1366, height: 768 })
    await page.goto('/styleguide', { waitUntil: 'networkidle' })
    const primaryButton = page.getByRole('button', { name: '主按钮', exact: true })
    await primaryButton.focus()
    await page.keyboard.press('Tab')
    await page.keyboard.press('Shift+Tab')
    const time = stamp()
    await addLabel(page, `PathLab · R2-fix1 · ${time.label}`)
    await page.screenshot({
      path: path.join(outputDir, `styleguide_focus_1366x768_${time.file}.png`),
      fullPage: false,
    })
  })
})

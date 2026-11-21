// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

import { expect, test } from '@playwright/test'

const viewports = [
  { width: 1366, height: 768, name: '1366x768' },
  { width: 1920, height: 1080, name: '1920x1080' },
]

const pages = [
  { path: '/', name: 'home' },
  { path: '/detect', name: 'detect' },
  { path: '/learn', name: 'learn' },
  { path: '/practice', name: 'practice' },
  { path: '/about', name: 'about' },
  { path: '/styleguide', name: 'styleguide' },
]

function stamp() {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  return {
    file: `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`,
    label: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`,
  }
}

test.describe('PathLab R2 截图', () => {
  for (const viewport of viewports) {
    for (const target of pages) {
      test(`${target.name} ${viewport.name}`, async ({ page }) => {
        const pageErrors: string[] = []
        page.on('pageerror', (error) => pageErrors.push(error.message))
        await page.setViewportSize({ width: viewport.width, height: viewport.height })

        await page.goto(target.path, { waitUntil: 'networkidle' })
        await expect(page.locator('main')).toBeVisible()
        await page.waitForTimeout(300)

        // 长页面截图时把固定页脚临时放到文档末尾，避免它遮住页面中间的内容。
        await page.addStyleTag({
          content: 'body { position: relative; } footer { position: static !important; }',
        })
        await page.waitForTimeout(100)

        const hasHorizontalScroll = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth + 1,
        )
        expect(hasHorizontalScroll, `${target.path} 不应出现横向滚动条`).toBe(false)
        expect(pageErrors, `${target.path} 不应有页面脚本错误`).toEqual([])

        const time = stamp()
        await page.evaluate(
          ({ labelText }) => {
            const existing = document.getElementById('pathlab-screenshot-label')
            if (existing) {
              existing.remove()
            }
            const label = document.createElement('div')
            label.id = 'pathlab-screenshot-label'
            label.textContent = labelText
            label.style.cssText = [
              'position:absolute',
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
          { labelText: `PathLab · R2 · ${time.label}` },
        )

        const outputDir = path.resolve(process.cwd(), '..', 'docs', 'screenshots', 'R2')
        await mkdir(outputDir, { recursive: true })
        const filePath = path.join(outputDir, `${target.name}_${viewport.name}_${time.file}.png`)
        await page.screenshot({ path: filePath, fullPage: true })
        console.log(`saved ${filePath}`)
      })
    }
  }
})

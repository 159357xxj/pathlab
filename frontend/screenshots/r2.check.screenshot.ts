// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2
import { expect, test } from '@playwright/test'

test.describe('PathLab R2 自查', () => {
  test('浏览器标题随页面变化', async ({ page }) => {
    await page.goto('/detect')
    await expect(page).toHaveTitle('盲道检测 · PathLab')
    await page.goto('/learn')
    await expect(page).toHaveTitle('原理教学 · PathLab')
  })

  test('首页 Tab 顺序能走到导航和三个入口，焦点框可见', async ({ page }) => {
    await page.goto('/')
    const focused: Array<{ text: string; outlineWidth: number }> = []
    for (let index = 0; index < 10; index += 1) {
      await page.keyboard.press('Tab')
      const info = await page.evaluate(() => {
        const element = document.activeElement as HTMLElement | null
        if (!element || element === document.body) {
          return null
        }
        const style = window.getComputedStyle(element)
        return {
          text: (element.textContent ?? element.getAttribute('aria-label') ?? '').trim(),
          outlineWidth: Number.parseFloat(style.outlineWidth) || 0,
        }
      })
      if (info) {
        focused.push(info)
      }
    }

    const texts = focused.map((item) => item.text)
    expect(texts.some((text) => text.includes('开始检测'))).toBe(true)
    expect(texts.some((text) => text.includes('先猜后看练习'))).toBe(true)
    expect(texts.some((text) => text.includes('学习原理'))).toBe(true)
    const startButton = focused.find((item) => item.text.includes('开始检测'))
    expect(startButton?.outlineWidth).toBeGreaterThan(0)
  })

  test('后端不可用时显示离线，恢复后显示在线', async ({ page }) => {
    await page.route('**/api/health', (route) => route.abort())
    await page.goto('/')
    await expect(page.getByText('离线，可用预设示例')).toBeVisible({ timeout: 10_000 })

    await page.unroute('**/api/health')
    await page.reload({ waitUntil: 'networkidle' })
    await expect(page.getByText('检测服务在线')).toBeVisible({ timeout: 10_000 })
  })
})

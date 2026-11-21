// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2；修改：R2-fix1 2026-11-21
import { expect, test } from '@playwright/test'

const FULL_SLIDER_HELP =
  '滑块只筛选同一次推理的结果，不会重新运行模型；本次没检出的物体，调低阈值也不会出现。'

function channelLuminance(channel: number): number {
  const value = channel / 255
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
}

function contrastRatio(foreground: string, background: string): number {
  const parse = (value: string) =>
    value
      .match(/[\d.]+/g)!
      .slice(0, 3)
      .map(Number)
  const fg = parse(foreground)
  const bg = parse(background)
  const fgLum =
    0.2126 * channelLuminance(fg[0]) +
    0.7152 * channelLuminance(fg[1]) +
    0.0722 * channelLuminance(fg[2])
  const bgLum =
    0.2126 * channelLuminance(bg[0]) +
    0.7152 * channelLuminance(bg[1]) +
    0.0722 * channelLuminance(bg[2])
  const lighter = Math.max(fgLum, bgLum)
  const darker = Math.min(fgLum, bgLum)
  return (lighter + 0.05) / (darker + 0.05)
}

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

  test('主/次/文字按钮的焦点同时有黄色外框、深色内边和普通阴影', async ({ page }) => {
    await page.goto('/styleguide')
    const targets = ['主按钮', '次按钮', '文字按钮']
    const found = new Map<string, { outlineWidth: number; boxShadow: string }>()

    for (let index = 0; index < 30 && found.size < targets.length; index += 1) {
      await page.keyboard.press('Tab')
      const info = await page.evaluate(() => {
        const element = document.activeElement as HTMLElement | null
        if (!element) {
          return null
        }
        const style = window.getComputedStyle(element)
        return {
          text: (element.textContent ?? '').trim(),
          outlineWidth: Number.parseFloat(style.outlineWidth) || 0,
          boxShadow: style.boxShadow,
        }
      })
      if (info && targets.includes(info.text) && !found.has(info.text)) {
        found.set(info.text, info)
      }
    }

    for (const target of targets) {
      const info = found.get(target)
      expect(info, `${target} 应能通过 Tab 聚焦`).toBeTruthy()
      expect(info!.outlineWidth).toBeGreaterThan(0)
      expect(info!.boxShadow).toContain('rgb(31, 35, 40) 0px 0px 0px 1px')
    }
    expect(found.get('主按钮')!.boxShadow).toContain('rgba(0, 0, 0, 0.04)')
  })

  test('后端不可用时显示离线，恢复后显示在线', async ({ page }) => {
    await page.route('**/api/health', (route) => route.abort())
    await page.goto('/')
    await expect(page.getByText('离线，可用预设示例')).toBeVisible({ timeout: 10_000 })

    await page.unroute('**/api/health')
    await page.reload({ waitUntil: 'networkidle' })
    await expect(page.getByText('检测服务在线')).toBeVisible({ timeout: 10_000 })
  })

  test('跨页 hash 能滚到 IoU 小节，普通切页回到顶部', async ({ page }) => {
    await page.goto('/practice')
    await page.getByRole('link', { name: '去 IoU 量尺看看' }).click()
    await expect(page).toHaveURL(/\/learn#iou$/)
    await page.waitForTimeout(600)

    const iou = await page.evaluate(() => {
      const target = document.getElementById('iou')
      return {
        scrollY: window.scrollY,
        top: target?.getBoundingClientRect().top ?? -999,
      }
    })
    expect(iou.scrollY).toBeGreaterThan(0)
    expect(iou.top).toBeGreaterThanOrEqual(0)
    expect(iou.top).toBeLessThanOrEqual(120)

    const thresholdTop = await page.evaluate(async () => {
      document.querySelector<HTMLAnchorElement>('nav[aria-label="本页目录"] a[href="#threshold"]')?.click()
      await new Promise((resolve) => window.setTimeout(resolve, 300))
      return document.getElementById('threshold')?.getBoundingClientRect().top ?? -999
    })
    expect(thresholdTop).toBeGreaterThanOrEqual(0)
    expect(thresholdTop).toBeLessThanOrEqual(120)

    await page.goto('/about')
    await page.evaluate(() => window.scrollTo(0, 400))
    await page.getByRole('link', { name: '盲道检测' }).click()
    await expect(page).toHaveURL(/\/detect$/)
    await page.waitForTimeout(200)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
  })

  test('1366 检测页侧栏内部滚动，页面和画布不跟着滚', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.goto('/detect')
    const aside = page.locator('aside[aria-label="检测操作面板"]')
    const before = await page.evaluate(() => {
      const element = document.querySelector('aside[aria-label="检测操作面板"]')
      if (!element) {
        return null
      }
      const style = window.getComputedStyle(element)
      return {
        overflowY: style.overflowY,
        scrollHeight: element.scrollHeight,
        clientHeight: element.clientHeight,
        pageOverflow: document.documentElement.scrollHeight - window.innerHeight,
      }
    })
    expect(before).not.toBeNull()
    expect(before!.overflowY).toBe('auto')
    expect(before!.scrollHeight).toBeGreaterThan(before!.clientHeight)
    expect(before!.pageOverflow).toBeLessThanOrEqual(1)

    await aside.hover()
    await page.mouse.wheel(0, 300)
    await page.waitForTimeout(200)
    const after = await page.evaluate(() => ({
      asideScrollTop:
        document.querySelector<HTMLElement>('aside[aria-label="检测操作面板"]')?.scrollTop ?? 0,
      pageScrollY: window.scrollY,
    }))
    expect(after.asideScrollTop).toBeGreaterThan(0)
    expect(after.pageScrollY).toBe(0)
  })

  test('滑块说明使用完整两句，置信度参数一致', async ({ page }) => {
    await page.goto('/detect')
    await expect(page.getByText(FULL_SLIDER_HELP)).toBeVisible()
    const detectSlider = page.locator('input[type="range"]').first()
    expect(await detectSlider.getAttribute('min')).toBe('0.05')
    expect(await detectSlider.inputValue()).toBe('0.25')

    await page.goto('/styleguide')
    await expect(page.getByText(FULL_SLIDER_HELP)).toBeVisible()
    const styleSlider = page.locator('input[type="range"]').first()
    expect(await styleSlider.getAttribute('min')).toBe('0.05')
    expect(await styleSlider.inputValue()).toBe('0.25')
  })

  test('首页主标题 40px，状态与对错徽章对比度达到 4.5', async ({ page }) => {
    await page.goto('/')
    const headingSize = await page.locator('h1').evaluate((element) =>
      Number.parseFloat(window.getComputedStyle(element).fontSize),
    )
    expect(headingSize).toBe(40)

    await page.goto('/styleguide')
    const badges = await page
      .locator('[data-testid="status-badge"], [data-testid="result-badge"]')
      .evaluateAll((elements) =>
        elements.map((element) => {
          const style = window.getComputedStyle(element)
          return {
            text: (element.textContent ?? '').trim(),
            color: style.color,
            background: style.backgroundColor,
          }
        }),
      )
    expect(badges.length).toBeGreaterThanOrEqual(6)
    for (const badge of badges) {
      const ratio = contrastRatio(badge.color, badge.background)
      expect(ratio, `${badge.text} 对比度 ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(4.5)
    }
  })
})

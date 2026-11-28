// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R7-fix1
// R7-fix1 生产预览自查：坏锚点在正式构建里同样不白屏，开发专用页面确实不存在。
import { expect, test } from '@playwright/test'

const DISCLAIMER = '检测结果仅用于教学与辅助分析，不代表盲道安全可通行。'

test('生产预览：坏锚点不白屏，免责声明和首页入口都在', async ({ page }) => {
  await page.goto('/learn#%E0%A4%A', { waitUntil: 'networkidle' })
  await expect(page.getByRole('heading', { level: 1 })).toContainText('原理教学')
  await expect(page.locator('footer')).toContainText(DISCLAIMER)
  await expect(page.getByTestId('error-boundary-app')).toHaveCount(0)

  await page.goto('/detect#%E0%A4%A', { waitUntil: 'networkidle' })
  await expect(page.getByRole('heading', { level: 1 })).toContainText('盲道检测')
  await expect(page.locator('footer')).toContainText(DISCLAIMER)
})

test('生产预览：开发专用页面与崩溃注入都不存在', async ({ page }) => {
  await page.goto('/dev-crash', { waitUntil: 'networkidle' })
  await expect(page.getByText('这个页面不存在')).toBeVisible()
  await expect(page.locator('footer')).toContainText(DISCLAIMER)

  // __crashLayout 只在开发模式生效，生产构建应按正常检测页渲染。
  await page.goto('/detect?__crashLayout=1', { waitUntil: 'networkidle' })
  await expect(page.getByRole('heading', { level: 1 })).toContainText('盲道检测')
  await expect(page.getByTestId('error-boundary-app')).toHaveCount(0)
})
// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-23，R4B；修改：R4B-fix1 2026-11-23
// R4B 生产构建：/author 应显示 404，且导航里没有入口。
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

import { expect, test } from '@playwright/test'

import { PROJECT_ROOT, addScreenshotLabel, stamp } from './r3bHelpers'

const ROUND = process.env.PATHLAB_ROUND ?? 'R4B'

test('R4B 生产构建访问 /author 显示 404', async ({ page }) => {
  await page.goto('/author', { waitUntil: 'networkidle' })
  await expect(page.getByText('404', { exact: true })).toBeVisible()
  await expect(
    page.getByRole('heading', { name: '这个页面不存在' }),
  ).toBeVisible()
  await expect(page.getByTestId('author-page')).toHaveCount(0)
  await expect(page.getByRole('link', { name: '示例制作工具' })).toHaveCount(0)
  await expect(page).toHaveTitle('页面不存在 · PathLab')

  const outputDir = path.join(PROJECT_ROOT, 'docs', 'screenshots', ROUND)
  await mkdir(outputDir, { recursive: true })
  const time = stamp()
  await addScreenshotLabel(page, ROUND, time.label)
  await page.screenshot({
    path: path.join(
      outputDir,
      `author_prod_404_1366x768_${time.file}.png`,
    ),
    fullPage: false,
  })
})
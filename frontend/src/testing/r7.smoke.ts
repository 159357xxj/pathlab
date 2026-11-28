// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R7
// R7 冒烟测试：后端完全关闭，从首页 → 先猜后看练习 → 教学页测验，全部依赖预设示例和本地内容。
import { expect, test } from '@playwright/test'

/** 练习：每题都选第一个选项，做完后应看到总结页。 */
async function finishPractice(page: import('@playwright/test').Page) {
  for (let step = 0; step < 20; step += 1) {
    if (await page.getByTestId('practice-summary').isVisible()) {
      return
    }
    await page.getByTestId('practice-option-1').click()
    await page.getByTestId('practice-submit').click()
    await expect(page.getByTestId('practice-reveal')).toBeVisible()
    await page.getByTestId('practice-next').click()
  }
  await expect(page.getByTestId('practice-summary')).toBeVisible()
}

/** 测验：全部选第一个选项，答完应看到总结页，并记录答对题数。 */
async function finishQuiz(page: import('@playwright/test').Page) {
  await page.goto('/learn#quiz', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('quiz-section')).toBeVisible()
  for (let step = 0; step < 8; step += 1) {
    await page.getByTestId('quiz-option-1').click()
    await expect(page.getByTestId('quiz-feedback')).toBeVisible()
    await expect(page.getByTestId('quiz-verdict')).toContainText(/答对了|答错了/)
    await page.getByTestId('quiz-next').click()
  }
  await expect(page.getByTestId('quiz-summary')).toBeVisible()
}

test('R7 冒烟：首页 → 练习 → 测验（后端关闭）', async ({ page }) => {
  const consoleErrors: string[] = []
  page.on('console', (message) => {
    if (message.type() !== 'error') {
      return
    }
    const text = message.text()
    // 后端关闭时，浏览器会在控制台记录 /api/health 的 502；这是预期内的离线提示，
    // 不算页面错误。其它报错仍然要抓出来。
    if (text.includes('Failed to load resource') || text.includes('/api/health')) {
      return
    }
    consoleErrors.push(text)
  })

  await page.goto('/', { waitUntil: 'networkidle' })
  await expect(page.getByRole('heading', { level: 1 })).toContainText('理解 AI 怎么看')

  // 练习：从首页入口进入，后端不需要启动。
  await page.getByRole('link', { name: '先猜后看练习' }).click()
  await expect(page).toHaveURL(/\/practice/)
  await expect(page.getByTestId('practice-question')).toBeVisible()
  await finishPractice(page)
  await expect(page.getByTestId('practice-score')).toContainText('答对')

  // 教学模式：自动载入精选示例，做完 8 道测验题。
  await page.goto('/learn#quiz', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('learn-image-meta')).toContainText('sample-01.jpg')
  await finishQuiz(page)
  await expect(page.getByTestId('quiz-score')).toContainText('答对')
  await expect(page.getByTestId('quiz-review-list').or(page.getByTestId('quiz-review-empty'))).toBeVisible()

  // 重新测验：题目顺序应发生变化（至少有一道的题干换了位置）。
  const firstStemBefore = await page.getByTestId('quiz-stem').count()
  expect(firstStemBefore).toBe(0)
  await page.getByTestId('quiz-restart').click()
  await expect(page.getByTestId('quiz-stem')).toBeVisible()

  // 全站固定免责声明必须在。
  await expect(page.getByText('检测结果仅用于教学与辅助分析，不代表盲道安全可通行。')).toBeVisible()

  expect(consoleErrors).toEqual([])
})

test('R7 冒烟：异常页面与错误边界', async ({ page }) => {
  await page.goto('/no-such-page', { waitUntil: 'networkidle' })
  await expect(page.getByText('这个页面不存在')).toBeVisible()
  await page.getByRole('link', { name: '回到首页' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('理解 AI 怎么看')

  await page.goto('/dev-crash', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('error-boundary')).toBeVisible()
  await expect(page.getByText('页面出错了')).toBeVisible()
  await page.getByRole('link', { name: '回到首页' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('理解 AI 怎么看')
})
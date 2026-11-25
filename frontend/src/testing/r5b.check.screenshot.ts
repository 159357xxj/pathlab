// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-25，R5B；修改：R5B-fix1 2026-11-25
// R5B 浏览器自查：首页和检测页入口、示例 A 全对、示例 B 的四种反馈分支、
// 漏检卡片、键盘操作、总结页胶囊、换示例和退出练习。全程不启动后端。
import { expect, test } from '@playwright/test'

import { closeNotice } from './r3bHelpers'
import {
  answer,
  answerAndNext,
  completeSample01Correctly,
  expectNoSignals,
  goNext,
  loadPractice,
  resetSignals,
  watchSignals,
} from './r5bHelpers'

test('R5B 首页入口与示例 A：隐藏 AI 判断、两题全对、锥桶漏检和总结', async ({
  page,
}) => {
  const signals = watchSignals(page)
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/', { waitUntil: 'networkidle' })

  await page.getByRole('link', { name: '先猜后看练习' }).click()
  await expect(page.getByTestId('practice-panel')).toBeVisible()
  await expect(page.getByTestId('practice-stage')).toHaveAttribute(
    'data-sample-id',
    'sample-01',
  )
  await expect(page.getByTestId('practice-stage')).toHaveAttribute(
    'data-image-ready',
    'true',
  )
  resetSignals(signals)

  // 练习开始隐藏 AI 占用判断和错误标记：检测页的自动卡片层不应出现。
  await expect(page.getByTestId('sample-error-layer')).toHaveCount(0)
  await expect(page.getByTestId('knowledge-card-layer')).toHaveCount(0)
  await expect(page.getByTestId('practice-panel')).toHaveAttribute(
    'data-question-kind',
    'box',
  )
  await expect(page.getByTestId('practice-progress')).toHaveText('第 1 / 5 题')
  await expect(page.getByTestId('practice-stage')).toHaveAttribute(
    'data-highlighted-target',
    'd1',
  )
  await expect(page.getByTestId('practice-stage')).toHaveAttribute(
    'data-show-blind-path',
    'false',
  )
  await expect(page.getByTestId('practice-ai-result')).toHaveCount(0)
  await expect(page.getByTestId('practice-question')).toHaveText(
    '你觉得这个框画得对吗？',
  )
  for (const index of [1, 2, 3, 4]) {
    const box = await page.getByTestId(`practice-option-${index}`).boundingBox()
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(48)
  }

  // 自行车第一题：学生对、AI 也对。
  await answer(page, 1)
  await expect(page.getByTestId('practice-feedback-title')).toHaveText(
    '判断正确！',
  )
  await expect(page.getByTestId('practice-ai-result')).toHaveText('画得对')
  await expect(page.getByTestId('practice-standard-answer')).toHaveText('画得对')
  await expect(page.getByTestId('practice-iou')).toContainText('IoU =')
  await expect(page.getByTestId('practice-card-button')).toHaveCount(0)
  await goNext(page)

  // 自行车第二题：显示盲道，学生对、AI 也对。
  await expect(page.getByTestId('practice-panel')).toHaveAttribute(
    'data-question-kind',
    'occupancy',
  )
  await expect(page.getByTestId('practice-stage')).toHaveAttribute(
    'data-show-blind-path',
    'true',
  )
  await answer(page, 1)
  await expect(page.getByTestId('practice-feedback-title')).toHaveText(
    '判断正确！',
  )
  await expect(page.getByTestId('practice-ai-result')).toHaveText('占用')
  await goNext(page)

  // 行人两题。
  await expect(page.getByTestId('practice-stage')).toHaveAttribute(
    'data-highlighted-target',
    'd2',
  )
  await answerAndNext(page, 1)
  await answerAndNext(page, 2)

  // 锥桶完全漏检：只有占用题，揭晓后自动弹出 unknown-class 卡片。
  await expect(page.getByTestId('practice-panel')).toHaveAttribute(
    'data-is-missed',
    'true',
  )
  await expect(page.getByTestId('practice-stage')).toHaveAttribute(
    'data-standard-box',
    'true',
  )
  await expect(page.getByTestId('practice-question')).toHaveText(
    '这个障碍物算不算占用盲道？',
  )
  await answer(page, 1)
  await expect(page.getByTestId('practice-feedback-title')).toHaveText(
    '这次你比 AI 判断得更准！',
  )
  await expect(page.getByTestId('practice-feedback-note')).toHaveText(
    'AI 漏检了它。',
  )
  await expect(page.getByTestId('practice-ai-result')).toHaveText('漏检（没有框）')
  const autoCard = page.locator(
    '[data-testid="practice-card-group"] [data-testid="knowledge-card"]',
  )
  await expect(autoCard).toHaveAttribute('data-card-id', 'unknown-class')
  await expect(autoCard).toHaveAttribute('data-expanded', 'true')
  await goNext(page)

  // 总结页：分数、知识点胶囊和再练一次。
  await expect(page.getByTestId('practice-summary')).toBeVisible()
  await expect(page.getByTestId('practice-score')).toHaveText('答对 5 / 5 题')
  await expect(page.getByTestId('practice-score-note')).toContainText('全部答对')
  await page.getByTestId('practice-summary-card-unknown-class').click()
  const summaryCard = page.getByTestId('practice-summary-card-detail')
  await expect(summaryCard.locator('[data-testid="knowledge-card"]')).toHaveAttribute(
    'data-card-id',
    'unknown-class',
  )
  await expect(summaryCard).toContainText('YOLO11n 用 COCO 数据集训练')
  await page.getByTestId('practice-restart').click()
  await expect(page.getByTestId('practice-panel')).toBeVisible()
  await expect(page.getByTestId('practice-progress')).toHaveText('第 1 / 5 题')

  expectNoSignals(signals)
})

test('R5B 示例 B：四种反馈分支、知识点卡片按钮和 3/5 总结', async ({ page }) => {
  const signals = watchSignals(page)
  await page.setViewportSize({ width: 1366, height: 768 })
  await loadPractice(page, 'sample-02')

  // 第一题：标准答案是位置偏了，学生选画得对；AI 也认为画得对。
  await expect(page.getByTestId('practice-stage')).toHaveAttribute(
    'data-highlighted-target',
    'd2',
  )
  await answer(page, 1)
  await expect(page.getByTestId('practice-feedback-title')).toHaveText(
    '你和 AI 都判断错了',
  )
  await expect(page.getByTestId('practice-feedback-note')).toHaveText(
    'AI 在这里也判断错了。',
  )
  await expect(page.getByTestId('practice-ai-result')).toHaveText('画得对')
  await expect(page.getByTestId('practice-standard-answer')).toHaveText(
    '框的位置偏了',
  )
  await expect(
    page.locator(
      '[data-testid="practice-card-group"] [data-testid="knowledge-card"][data-card-id="iou"]',
    ),
  ).toHaveAttribute('data-expanded', 'true')
  await goNext(page)

  // 第二题：AI 判为占用，标准答案也是占用；学生故意答不占用。
  await answer(page, 2)
  await expect(page.getByTestId('practice-feedback-title')).toHaveText(
    '这次没判断对，看看原因',
  )
  await expect(page.getByTestId('practice-card-button')).toBeVisible()
  await expect(page.getByTestId('practice-card-group')).toHaveCount(0)
  await page.getByTestId('practice-card-button').click()
  await expect(
    page.locator(
      '[data-testid="practice-card-group"] [data-testid="knowledge-card"][data-card-id="ground-point"]',
    ),
  ).toHaveAttribute('data-expanded', 'true')
  await goNext(page)

  // 盆栽两题：学生对、AI 也对。
  await answerAndNext(page, 1)
  await answerAndNext(page, 3)

  // 狗框是误检：学生选“这里根本没有障碍物”，比 AI 更准。
  await answer(page, 4)
  await expect(page.getByTestId('practice-feedback-title')).toHaveText(
    '这次你比 AI 判断得更准！',
  )
  await expect(page.getByTestId('practice-standard-answer')).toHaveText(
    '这里根本没有障碍物',
  )
  await expect(
    page.locator(
      '[data-testid="practice-card-group"] [data-testid="knowledge-card"][data-card-id="false-positive"]',
    ),
  ).toHaveAttribute('data-expanded', 'true')
  await goNext(page)

  await expect(page.getByTestId('practice-score')).toHaveText('答对 3 / 5 题')
  await expect(page.getByTestId('practice-score-note')).toContainText(
    '大部分判断是对的',
  )
  expectNoSignals(signals)
})

test('R5B 数字键选择、回车看答案和进入下一题', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await loadPractice(page, 'sample-01')

  await page.keyboard.press('1')
  await expect(page.getByTestId('practice-option-1')).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('practice-reveal')).toBeVisible()
  await expect(page.getByTestId('practice-feedback-title')).toHaveText(
    '判断正确！',
  )
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('practice-progress')).toHaveText('第 2 / 5 题')
  await expect(page.getByTestId('practice-panel')).toHaveAttribute(
    'data-question-kind',
    'occupancy',
  )

  await page.keyboard.press('1')
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('practice-reveal')).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('practice-progress')).toHaveText('第 3 / 5 题')
})

test('R5B 检测页入口、退出练习和换一张示例', async ({ page }) => {
  const signals = watchSignals(page)
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/detect?sample=sample-01', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('detect-stage')).toHaveAttribute(
    'data-sample-id',
    'sample-01',
  )
  await closeNotice(page)
  await page.getByRole('button', { name: '先猜后看练习' }).click()
  await expect(page).toHaveURL(/\/practice$/)
  await expect(page.getByTestId('practice-panel')).toBeVisible()
  await expect(page.getByTestId('practice-stage')).toHaveAttribute(
    'data-sample-id',
    'sample-01',
  )

  await page.getByTestId('practice-exit').click()
  await expect(page).toHaveURL(/\/detect$/)
  await expect(page.getByTestId('detect-stage')).toHaveAttribute(
    'data-sample-id',
    'sample-01',
  )

  await completeSample01Correctly(page)
  await page.getByTestId('practice-change-sample').click()
  await expect(page.getByTestId('sample-gallery')).toBeVisible()
  await page.getByTestId('sample-card-sample-02').click()
  await expect(page.getByTestId('sample-gallery')).toHaveCount(0)
  await expect(page.getByTestId('practice-stage')).toHaveAttribute(
    'data-sample-id',
    'sample-02',
  )
  await expect(page.getByTestId('practice-progress')).toHaveText('第 1 / 5 题')
  await expect(page.getByTestId('practice-panel')).toHaveAttribute(
    'data-question-kind',
    'box',
  )
  expectNoSignals(signals)
})
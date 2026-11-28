// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-26，R6B；修改：R6B-fix1 2026-11-28
// R6B 浏览器自查：IoU 量尺（拖动、缩放、方向键、挑战一、重置）、挑战二四组估计、
// 错误案例卡片与五种类型、深链接和练习揭晓的 IoU 入口，以及 R6A 三节回归。
// 全程只读本地示例，不启动后端。
import { expect, test } from '@playwright/test'

import { expectSectionAtTop, expectNoBlockingSignals, setRangeValue, watchSignals } from './r6aHelpers'
import { answer } from './r5bHelpers'
import { dragOnBoard, loadLearnAt, readIou } from './r6bHelpers'

test('IoU 量尺：初始值、鼠标拖动、四角缩放、方向键、挑战一与重置', async ({
  page,
}) => {
  const signals = watchSignals(page)
  await page.setViewportSize({ width: 1366, height: 768 })
  await loadLearnAt(page, 'iou')
  await expectSectionAtTop(page, 'iou')

  // 初始位置：IoU 约 0.46，略低于 0.5，挑战一还没达成。
  await expect(page.getByTestId('iou-value')).toHaveText('0.46')
  await expect(page.getByTestId('iou-challenge1')).toHaveAttribute(
    'data-achieved',
    'false',
  )
  await expect(page.getByTestId('iou-challenge1-done')).toHaveCount(0)
  await expect(page.getByTestId('iou-intersection')).toHaveCount(1)
  await expect(page.getByTestId('iou-union-outline')).toHaveCount(1)
  await expect(page.getByTestId('iou-bar-mid')).toHaveCount(1)
  await expect(page.getByTestId('iou-intersection-area')).not.toHaveText('0')
  await expect(page.getByTestId('iou-union-area')).not.toHaveText('0')

  // 鼠标拖动蓝框中心：IoU 上升并完成挑战一（只出现一次成功提示）。
  await dragOnBoard(page, { x: 285, y: 240 }, { x: 255, y: 220 })
  await expect.poll(() => readIou(page)).toBeGreaterThan(0.5)
  await expect(page.getByTestId('iou-challenge1')).toHaveAttribute(
    'data-passed',
    'true',
  )
  await expect(page.getByTestId('iou-challenge1-done')).toBeVisible()
  await expect(page.getByTestId('iou-challenge1-done')).toContainText('做到了')

  // 拖右下角缩小蓝框：框的宽度变小，数值跟着变。
  const widthBefore = Number(
    await page.getByTestId('iou-box-b').getAttribute('width'),
  )
  await dragOnBoard(page, { x: 345, y: 310 }, { x: 315, y: 280 })
  const widthAfter = Number(
    await page.getByTestId('iou-box-b').getAttribute('width'),
  )
  expect(widthAfter).toBeLessThan(widthBefore)

  // 重置回到初始位置。
  await page.getByTestId('iou-reset').click()
  await expect(page.getByTestId('iou-value')).toHaveText('0.46')
  await expect(page.getByTestId('iou-challenge1')).toHaveAttribute(
    'data-achieved',
    'false',
  )

  // 键盘：Tab 选中画板后用方向键移动蓝框，Shift 走得更远。
  await page.getByTestId('iou-board').focus()
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await expect(page.getByTestId('iou-value')).toHaveText('0.48')
  await page.keyboard.press('Shift+ArrowUp')
  await expect.poll(() => readIou(page)).toBeGreaterThan(0.5)
  await expect(page.getByTestId('iou-challenge1-done')).toBeVisible()

  expectNoBlockingSignals(signals)
})

test('挑战二：四组先用滑块估计，再揭晓实际值与误差', async ({ page }) => {
  const signals = watchSignals(page)
  await page.setViewportSize({ width: 1366, height: 768 })
  await loadLearnAt(page, 'iou')

  const challenge = page.getByTestId('iou-challenge2')
  await challenge.scrollIntoViewIfNeeded()
  await expect(challenge).toHaveAttribute('data-group', 'challenge-01')
  await expect(page.getByTestId('iou-challenge-progress')).toHaveText('第 1 / 4 组')
  // 估计题的框也是示意图，必须有“教学示意”标签。
  await expect(challenge).toContainText('教学示意')

  const expected = [
    { group: 'challenge-01', actual: '0.15', error: '0.35' },
    { group: 'challenge-02', actual: '0.36', error: '0.14' },
    { group: 'challenge-03', actual: '0.55', error: '0.05' },
    { group: 'challenge-04', actual: '0.79', error: '0.29' },
  ]

  for (const [index, item] of expected.entries()) {
    await expect(challenge).toHaveAttribute('data-group', item.group)
    await expect(page.getByTestId('iou-challenge-progress')).toHaveText(
      `第 ${index + 1} / 4 组`,
    )
    await setRangeValue(page, 'iou-estimate-slider', 0.5)
    await expect(page.getByTestId('iou-reveal-result')).toHaveCount(0)
    await page.getByTestId('iou-reveal').click()
    await expect(page.getByTestId('iou-actual')).toHaveText(item.actual)
    await expect(page.getByTestId('iou-estimate-error')).toHaveText(item.error)
    await expect(page.getByTestId('iou-feedback')).not.toBeEmpty()
    await expect(page.getByTestId('iou-estimate-slider')).toBeDisabled()
    await expect(page.getByTestId('iou-reveal')).toBeDisabled()
    if (index < expected.length - 1) {
      await page.getByTestId('iou-next').click()
    }
  }

  // 最后一组揭晓后可以重新开始。
  await expect(page.getByTestId('iou-restart')).toBeVisible()
  await page.getByTestId('iou-restart').click()
  await expect(challenge).toHaveAttribute('data-group', 'challenge-01')
  await expect(page.getByTestId('iou-reveal-result')).toHaveCount(0)

  expectNoBlockingSignals(signals)
})

test('错误案例：卡片、占位提示与五种错误类型的灰色状态', async ({ page }) => {
  const signals = watchSignals(page)
  await page.setViewportSize({ width: 1366, height: 768 })
  await loadLearnAt(page, 'errors')
  await expectSectionAtTop(page, 'errors')

  const list = page.getByTestId('error-case-list')
  await expect(list).toBeVisible()
  await expect(list.locator('li')).toHaveCount(2)
  await expect(page.getByTestId('error-case-sample-01')).toHaveAttribute(
    'data-error-case',
    'unknown_class',
  )
  await expect(page.getByTestId('error-case-sample-02')).toHaveAttribute(
    'data-error-case',
    'false_positive',
  )
  await expect(page.getByTestId('error-case-placeholder-notice')).toContainText(
    '待补充真实案例',
  )

  // 案例里有缩略图、错误类型、原因说明和进入检测页的按钮。
  await expect(page.getByTestId('error-case-sample-01')).toContainText('错误类型')
  await expect(page.getByTestId('error-case-sample-01')).toContainText('错在哪里')
  await expect(page.getByTestId('error-case-open-sample-01')).toHaveAttribute(
    'href',
    '/detect?sample=sample-01',
  )

  // 知识点卡片入口可以展开，并带“去教学页看详细讲解”的锚点（展开键绑定到 sample-01 这个实例）。
  await page.getByTestId('error-case-card-toggle-sample-01-unknown-class').click()
  await expect(
    page.getByTestId('error-case-card-detail-sample-01-unknown-class'),
  ).toBeVisible()
  await expect(
    page.getByTestId('error-case-card-detail-sample-01-unknown-class').locator('a'),
  ).toHaveAttribute('href', '/learn#errors')

  // 五种错误类型：有案例的两种高亮，其余三种是灰色“暂无案例”。
  await expect(page.getByTestId('error-type-list').locator('li')).toHaveCount(5)
  await expect(page.getByTestId('error-type-unknown_class')).toHaveAttribute(
    'data-has-case',
    'true',
  )
  await expect(page.getByTestId('error-type-false_positive')).toHaveAttribute(
    'data-has-case',
    'true',
  )
  for (const type of ['missed', 'occlusion', 'bad_polygon']) {
    await expect(page.getByTestId(`error-type-${type}`)).toHaveAttribute(
      'data-has-case',
      'false',
    )
    await expect(page.getByTestId(`error-type-${type}`)).toContainText('暂无案例')
  }

  expectNoBlockingSignals(signals)
})

test('回归：深链接、练习揭晓的 IoU 入口与 R6A 三节', async ({ page }) => {
  const signals = watchSignals(page)
  await page.setViewportSize({ width: 1366, height: 768 })

  // 直接打开 #iou 会滚动到 IoU 一节。
  await loadLearnAt(page, 'iou')
  await expectSectionAtTop(page, 'iou')

  // 练习揭晓里的“去 IoU 量尺看看”能跳到 #iou 一节。
  await page.goto('/practice?sample=sample-01', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('practice-panel')).toBeVisible()
  await answer(page, 1)
  await expect(page.getByTestId('practice-iou-link')).toHaveAttribute(
    'href',
    '/learn#iou',
  )
  await page.getByTestId('practice-iou-link').click()
  await expect(page).toHaveURL(/#iou$/)
  await expect(page.getByTestId('learn-section-iou')).toBeVisible()
  await expectSectionAtTop(page, 'iou')

  // R6A 三节仍然可用：分步讲解、阈值、盲道演示。
  await page.goto('/learn#steps', { waitUntil: 'networkidle' })
  await page.getByTestId('learn-step-tab-3').click()
  await expect(page.getByTestId('learn-stage-candidates')).toBeVisible()
  await page.goto('/learn#threshold', { waitUntil: 'networkidle' })
  await setRangeValue(page, 'learn-threshold-slider', 0.9)
  await expect(page.getByTestId('threshold-kept')).toHaveText('1')
  await page.goto('/learn#polygon', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('polygon-stage')).toHaveAttribute(
    'data-image-ready',
    'true',
  )

  expectNoBlockingSignals(signals)
})
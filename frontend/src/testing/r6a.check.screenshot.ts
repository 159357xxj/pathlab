// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-26，R6A
// R6A 浏览器自查：直接打开 /learn 自动载入示例、5 步讲解、边缘滤镜、
// 候选框信息卡、阈值联动、盲道顶点实时重判与恢复，以及知识点卡片锚点回归。
import path from 'node:path'

import { expect, test } from '@playwright/test'

import { closeNotice, uploadImage } from './r3bHelpers'
import {
  expectNoBlockingSignals,
  expectSectionAtTop,
  loadLearn,
  setRangeValue,
  watchSignals,
} from './r6aHelpers'

const SAMPLE_IMAGE = path.join(
  process.cwd(),
  'public',
  'samples',
  'sample-01.jpg',
)

const MOCK_DETECTION_RESPONSE = {
  image: { width: 1600, height: 1200 },
  model: 'yolo11n',
  conf_floor: 0.05,
  default_threshold: 0.25,
  review_overlap_ratio: 0.2,
  inference_ms: 1,
  detections: [
    {
      id: 'd1',
      class_name: 'potted plant',
      label_zh: '盆栽',
      confidence: 0.71,
      box: [610, 760, 830, 1040],
      ground_point: [720, 1040],
      overlap_ratio: 0,
      status: 'clear',
      reason: '接地点不在盲道内，重叠比例 0%',
    },
  ],
}

test('直接打开 /learn 自动载入 featured 示例，两种分辨率无横向滚动', async ({
  page,
}) => {
  for (const viewport of [
    { width: 1366, height: 768 },
    { width: 1920, height: 1080 },
  ]) {
    const signals = watchSignals(page)
    await page.setViewportSize(viewport)
    await page.goto('/learn', { waitUntil: 'networkidle' })

    await expect(page.getByTestId('learn-case-banner')).toBeVisible()
    await expect(page.getByTestId('learn-sample-notice')).toBeVisible()
    await expect(page.getByTestId('learn-sample-notice')).toContainText(
      '正在使用示例图片',
    )
    await expect(page.getByTestId('learn-sample-notice')).toHaveAttribute(
      'data-auto-loaded',
      'true',
    )
    await expect(page.getByTestId('learn-image-meta')).toContainText('sample-01.jpg')
    await expect(page.getByTestId('learn-image-meta')).toContainText('盲道 1 个')
    await expect(page.getByTestId('learn-toc-steps')).toHaveAttribute(
      'aria-current',
      'location',
    )
    await expect(page.getByTestId('lesson-summary')).toHaveCount(3)
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true)

    expectNoBlockingSignals(signals)
    const detectRequests = signals.apiRequests.filter((request) =>
      request.includes('/api/detect'),
    )
    expect(detectRequests).toEqual([])
  }
})

test('分步讲解五步可切换，边缘滤镜有教学示意，候选框可点开信息卡', async ({
  page,
}) => {
  const signals = watchSignals(page)
  await loadLearn(page, 'steps')

  await page.getByTestId('learn-step-tab-2').click()
  await expect(page.getByTestId('learn-step-panel-2')).toBeVisible()
  await expect(page.getByTestId('edge-filter-demo')).toHaveAttribute(
    'data-edge-ready',
    'true',
  )
  await expect(
    page.getByTestId('edge-filter-demo').getByText('教学示意', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByText(
      '这是用边缘滤镜做的示意，不是神经网络内部的真实特征。',
    ),
  ).toBeVisible()
  await expect(page.getByTestId('sobel-canvas')).toBeVisible()

  await page.getByTestId('learn-step-tab-3').click()
  await expect(page.getByTestId('learn-step-panel-3')).toBeVisible()
  await expect(
    page.getByTestId('learn-stage-candidates').getByTestId('output-tag'),
  ).toContainText('模型真实输出')
  await expect(page.getByTestId('real-output-note')).toBeVisible()
  await expect(page.getByTestId('real-output-note')).toContainText(
    '模型真实输出',
  )
  await page
    .getByTestId('learn-stage-candidates')
    .getByTestId('learn-box-d1')
    .click()
  await expect(page.getByTestId('box-info-card')).toBeVisible()
  await expect(page.getByTestId('box-info-card')).toContainText('自行车')
  await expect(page.getByTestId('box-info-card')).toContainText('0.92')
  await expect(page.getByTestId('box-info-card')).toContainText('(548, 872)')
  await page
    .getByTestId('box-info-card')
    .getByRole('button', { name: '关闭框信息' })
    .click()
  await expect(page.getByTestId('box-info-card')).toHaveCount(0)

  await page.getByTestId('learn-step-tab-4').click()
  await expect(page.getByTestId('step-threshold-counts')).toContainText('保留 2')
  await expect(page.getByTestId('step-threshold-counts')).toContainText('隐藏 0')
  const stepSlider = page.getByRole('slider', {
    name: '置信度阈值（分步演示）',
  })
  await stepSlider.evaluate((element) => {
    const input = element as HTMLInputElement
    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )?.set
    setter?.call(input, '0.9')
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await expect(stepSlider).toHaveValue('0.9')
  await expect(page.getByTestId('step-threshold-counts')).toContainText('保留 1')
  await expect(page.getByTestId('step-threshold-counts')).toContainText('隐藏 1')
  await expect(
    page.getByTestId('learn-stage-threshold-step').getByTestId('output-tag'),
  ).toContainText('模型真实输出')
  await stepSlider.evaluate((element) => {
    const input = element as HTMLInputElement
    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )?.set
    setter?.call(input, '0.25')
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await expect(stepSlider).toHaveValue('0.25')

  await page.getByTestId('learn-step-tab-5').click()
  await expect(page.getByTestId('learn-step-panel-5')).toBeVisible()
  await expect(page.getByTestId('learn-stage-results')).toContainText('疑似占用')
  await expect(page.getByTestId('learn-stage-results')).toContainText('未占用')
  await expect(page.getByTestId('result-status-counts')).toBeVisible()
  await expect(page.getByRole('button', { name: '下一步' })).toBeDisabled()

  expectNoBlockingSignals(signals)
})

test('置信度阈值：计数、竖线和 0.05 / 0.8 两个实验同步变化', async ({
  page,
}) => {
  const signals = watchSignals(page)
  await loadLearn(page, 'threshold')
  await expect(page.getByTestId('learn-threshold-value')).toHaveText('0.25')
  await expect(page.getByTestId('threshold-kept')).toHaveText('2')
  await expect(page.getByTestId('threshold-hidden')).toHaveText('0')
  await expect(page.getByTestId('threshold-bar-d1')).toBeVisible()
  await expect(page.getByTestId('threshold-bar-d2')).toBeVisible()
  await expect(
    page.getByText(
      '滑块只是筛选本次识别的结果，不会重新运行模型；模型本次没有检出的物体，调低阈值也不会出现。',
    ),
  ).toBeVisible()

  await setRangeValue(page, 'learn-threshold-slider', 0.9)
  await expect(page.getByTestId('threshold-kept')).toHaveText('1')
  await expect(page.getByTestId('threshold-hidden')).toHaveText('1')
  await expect(page.getByTestId('threshold-line')).toHaveAttribute(
    'style',
    /left:\s*90%/,
  )

  // 换成包含低分候选的 sample-02，再验证 0.05 和 0.8 的实际计数。
  await page.getByRole('button', { name: '从示例中选择' }).click()
  await expect(page.getByTestId('sample-card-sample-02')).toBeVisible()
  await page.getByTestId('sample-card-sample-02').click()
  await expect(page.getByTestId('learn-image-meta')).toContainText('sample-02.jpg')
  await setRangeValue(page, 'learn-threshold-slider', 0.25)
  await expect(page.getByTestId('threshold-kept')).toHaveText('3')
  await expect(page.getByTestId('threshold-hidden')).toHaveText('0')

  await page.getByTestId('threshold-tip-1').click()
  await expect(page.getByTestId('learn-threshold-value')).toHaveText('0.05')
  await expect(page.getByTestId('threshold-kept')).toHaveText('3')
  await expect(page.getByTestId('threshold-hidden')).toHaveText('0')

  await page.getByTestId('threshold-tip-2').click()
  await expect(page.getByTestId('learn-threshold-value')).toHaveText('0.80')
  await expect(page.getByTestId('threshold-kept')).toHaveText('0')
  await expect(page.getByTestId('threshold-hidden')).toHaveText('3')

  expectNoBlockingSignals(signals)
})

test('盲道演示：拖动顶点实时更新，恢复按钮还原', async ({ page }) => {
  const signals = watchSignals(page)
  await loadLearn(page, 'polygon')
  await expect(page.getByTestId('polygon-stage')).toHaveAttribute(
    'data-image-ready',
    'true',
  )
  const target = page.getByTestId('polygon-target-d1')
  await expect(target).toHaveAttribute('data-status', 'suspected')
  await expect(target).toHaveAttribute('data-overlap', '94')
  await expect(target).toContainText('在盲道内')
  await expect(page.getByTestId('polygon-rule-steps').locator('li')).toHaveCount(3)
  await expect(
    page.getByTestId('perspective-demo').getByText('教学示意', { exact: true }),
  ).toBeVisible()

  // 1366×768 下固定页脚会挡住图片底边，先像真实用户一样向下滚一点，再拖顶点。
  await page.evaluate(() => window.scrollBy({ top: 220, behavior: 'instant' }))
  await page.waitForTimeout(200)
  const vertex = page.getByTestId('polygon-vertex-sample-polygon-1-1')
  const vertexBox = await vertex.boundingBox()
  if (!vertexBox) {
    throw new Error('找不到可拖动的盲道顶点')
  }
  await page.mouse.move(
    vertexBox.x + vertexBox.width / 2,
    vertexBox.y + vertexBox.height / 2,
  )
  await page.mouse.down()
  await page.mouse.move(
    vertexBox.x + vertexBox.width / 2 - 150,
    vertexBox.y + vertexBox.height / 2,
    { steps: 16 },
  )
  await page.mouse.up()

  await expect
    .poll(async () => target.getAttribute('data-status'), { timeout: 5_000 })
    .not.toBe('suspected')
  const changedOverlap = await target.getAttribute('data-overlap')
  expect(changedOverlap).not.toBe('94')
  await expect(target).toContainText('在盲道外')

  await page.getByTestId('restore-polygon').click()
  await expect(target).toHaveAttribute('data-status', 'suspected')
  await expect(target).toHaveAttribute('data-overlap', '94')

  expectNoBlockingSignals(signals)
})

test('知识点卡片跳转到 #steps、#threshold、#polygon 后定位正确', async ({
  page,
}) => {
  const signals = watchSignals(page)
  await page.route('**/api/health', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ status: 'ok', model_loaded: true }),
    })
  })
  await page.route('**/api/detect', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(MOCK_DETECTION_RESPONSE),
    })
  })

  await page.goto('/detect', { waitUntil: 'networkidle' })
  await uploadImage(page, SAMPLE_IMAGE)
  await closeNotice(page)
  await page.getByTestId('start-detect').click()
  await page.getByRole('button', { name: '仍然检测' }).click()
  await expect(page.getByTestId('target-list')).toBeVisible({ timeout: 15_000 })
  await closeNotice(page)
  signals.apiRequests.length = 0

  const openCorrection = async (choice: 'box' | 'missed' | 'occupancy') => {
    await page.getByTestId('report-ai-wrong-d1').click()
    await page.getByTestId(`correction-choice-${choice}`).click()
    await expect(page.getByTestId('correction-cards-panel')).toBeVisible()
  }

  await openCorrection('box')
  await page.locator('[data-testid="knowledge-card-pill"][data-card-id="class"]').click()
  const stepsLink = page.getByTestId('knowledge-card-learn-link')
  await expect(stepsLink).toHaveAttribute('href', '/learn#steps')
  await stepsLink.click()
  await expect(page).toHaveURL(/\/learn#steps$/)
  await expect(page.getByTestId('learn-section-steps')).toBeVisible()
  await expectSectionAtTop(page, 'steps')
  await expect(page.getByTestId('learn-toc-steps')).toHaveAttribute(
    'aria-current',
    'location',
  )

  await page.goBack()
  await expect(page.getByTestId('target-list')).toBeVisible()
  await openCorrection('missed')
  await page
    .locator('[data-testid="knowledge-card-pill"][data-card-id="confidence"]')
    .click()
  const thresholdLink = page.getByTestId('knowledge-card-learn-link')
  await expect(thresholdLink).toHaveAttribute('href', '/learn#threshold')
  await thresholdLink.click()
  await expect(page).toHaveURL(/\/learn#threshold$/)
  await expect(page.getByTestId('learn-section-threshold')).toBeVisible()
  await expectSectionAtTop(page, 'threshold')
  await expect(page.getByTestId('learn-toc-threshold')).toHaveAttribute(
    'aria-current',
    'location',
  )

  await page.goBack()
  await expect(page.getByTestId('target-list')).toBeVisible()
  await openCorrection('occupancy')
  await page
    .locator('[data-testid="knowledge-card-pill"][data-card-id="polygon"]')
    .click()
  const polygonLink = page.getByTestId('knowledge-card-learn-link')
  await expect(polygonLink).toHaveAttribute('href', '/learn#polygon')
  await polygonLink.click()
  await expect(page).toHaveURL(/\/learn#polygon$/)
  await expect(page.getByTestId('learn-section-polygon')).toBeVisible()
  await expectSectionAtTop(page, 'polygon')
  await expect(page.getByTestId('learn-toc-polygon')).toHaveAttribute(
    'aria-current',
    'location',
  )

  expectNoBlockingSignals(signals)
})
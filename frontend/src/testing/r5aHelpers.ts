// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-24，R5A
import { expect, type Page } from '@playwright/test'

import {
  FRONTEND_ROOT,
  closeNotice,
} from './r3bHelpers'
import path from 'node:path'

export const UPLOAD_IMAGE = path.join(
  FRONTEND_ROOT,
  'public',
  'samples',
  'sample-02.jpg',
)

const UPLOAD_DETECTION_RESPONSE = {
  image: { width: 1600, height: 1200 },
  model: 'yolo11n',
  conf_floor: 0.05,
  default_threshold: 0.25,
  review_overlap_ratio: 0.2,
  inference_ms: 126,
  detections: [
    {
      id: 'd1',
      class_name: 'person',
      label_zh: '行人',
      confidence: 0.88,
      box: [700, 450, 850, 1000],
      ground_point: [775, 1000],
      overlap_ratio: 0.42,
      status: 'suspected',
      reason: '底边中心点位于盲道区域内',
    },
  ],
}

/** R5A 浏览器自查和截图只跑前端；上传流程用本地图片和内存里的假响应。 */
export async function prepareUploadCorrection(page: Page) {
  await page.route('**/api/health', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ status: 'ok', model_loaded: true, model: 'yolo11n' }),
    })
  })
  await page.route('**/api/detect', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(UPLOAD_DETECTION_RESPONSE),
    })
  })

  await page.goto('/detect', { waitUntil: 'networkidle' })
  await page.locator('input[type="file"]').setInputFiles(UPLOAD_IMAGE)
  await expect(page.getByTestId('detect-stage')).toHaveAttribute(
    'data-image-ready',
    'true',
  )
  await closeNotice(page)

  await page.getByTestId('start-detect').click()
  await page.getByRole('button', { name: '仍然检测' }).click()
  await expect(page.getByTestId('detecting-overlay')).toHaveCount(0, {
    timeout: 10_000,
  })
  await expect(page.getByTestId('target-item-d1')).toBeVisible()
  await closeNotice(page)
}

export async function openCorrection(
  page: Page,
  source: 'item' | 'missing',
  choice: 'box' | 'missed' | 'occupancy',
) {
  if (source === 'item') {
    await page.getByTestId('report-ai-wrong-d1').click()
  } else {
    await page.getByTestId('report-ai-missed').click()
  }
  await expect(page.getByTestId('correction-picker')).toBeVisible()
  await page.getByTestId(`correction-choice-${choice}`).click()
  await expect(page.getByTestId('correction-cards-panel')).toBeVisible()
}
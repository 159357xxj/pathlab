// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-25，R5B
import { expect, type Page } from '@playwright/test'

export interface PageSignals {
  apiRequests: string[]
  pageErrors: string[]
  consoleErrors: string[]
}

export function watchSignals(page: Page): PageSignals {
  const signals: PageSignals = {
    apiRequests: [],
    pageErrors: [],
    consoleErrors: [],
  }
  page.on('pageerror', (error) => signals.pageErrors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') {
      signals.consoleErrors.push(message.text())
    }
  })
  page.on('request', (request) => {
    const pathname = new URL(request.url()).pathname
    if (pathname.startsWith('/api/')) {
      signals.apiRequests.push(`${request.method()} ${pathname}`)
    }
  })
  return signals
}

export async function loadPractice(page: Page, sampleId = 'sample-01') {
  await page.goto(`/practice?sample=${sampleId}`, { waitUntil: 'networkidle' })
  await expect(page.getByTestId('practice-panel')).toBeVisible()
  await expect(page.getByTestId('practice-stage')).toHaveAttribute(
    'data-sample-id',
    sampleId,
  )
  await expect(page.getByTestId('practice-stage')).toHaveAttribute(
    'data-image-ready',
    'true',
  )
}

export async function answer(
  page: Page,
  optionIndex: number,
  { submit = true }: { submit?: boolean } = {},
) {
  await page.getByTestId(`practice-option-${optionIndex}`).click()
  if (submit) {
    await page.getByTestId('practice-submit').click()
    await expect(page.getByTestId('practice-reveal')).toBeVisible()
  }
}

export async function goNext(page: Page) {
  await page.getByTestId('practice-next').click()
}

export async function answerAndNext(
  page: Page,
  optionIndex: number,
) {
  await answer(page, optionIndex)
  await goNext(page)
}

/** 示例 A 全对：自行车框/占用、行人框/占用、锥桶漏检占用。 */
export async function completeSample01Correctly(page: Page) {
  await loadPractice(page, 'sample-01')
  await answerAndNext(page, 1)
  await answerAndNext(page, 1)
  await answerAndNext(page, 1)
  await answerAndNext(page, 2)
  await answer(page, 1)
  await goNext(page)
  await expect(page.getByTestId('practice-summary')).toBeVisible()
}

/** 首页在示例载入前会探测一次服务状态；进入练习后从这里开始只检查练习自身。 */
export function resetSignals(signals: PageSignals) {
  signals.apiRequests.length = 0
  signals.pageErrors.length = 0
  signals.consoleErrors.length = 0
}

export async function expectNoSignals(signals: PageSignals) {
  // 页面顶部的服务状态灯在示例载入前可能探测一次 /api/health；
  // 练习本身只读本地示例，不应出现 /api/detect 等其他请求。
  expect(
    signals.apiRequests.filter((request) => !request.endsWith('/api/health')),
  ).toEqual([])
  expect(signals.pageErrors).toEqual([])
  expect(signals.consoleErrors).toEqual([])
}
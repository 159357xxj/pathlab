// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-26，R6A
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

export async function loadLearn(page: Page, hash?: string) {
  await page.goto(hash ? `/learn#${hash}` : '/learn', {
    waitUntil: 'networkidle',
  })
  await expect(page.getByTestId('learn-case-banner')).toBeVisible()
  await expect(page.getByTestId('learn-image-meta')).toContainText('sample-01.jpg')
  await expect(page.getByTestId('learn-sample-notice')).toContainText(
    '正在使用示例图片',
  )
  await page.waitForTimeout(350)
}

export async function setRangeValue(
  page: Page,
  locatorTestId: string,
  value: number,
) {
  const slider = page.getByTestId(locatorTestId)
  await slider.evaluate((element, nextValue) => {
    const input = element as HTMLInputElement
    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )?.set
    setter?.call(input, String(nextValue))
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
  }, value)
  await expect(slider).toHaveValue(String(value))
}

export async function expectSectionAtTop(page: Page, id: string) {
  await expect
    .poll(
      async () => {
        const top = await page.evaluate((sectionId) => {
          const element = document.getElementById(sectionId)
          return element ? element.getBoundingClientRect().top : null
        }, id)
        return top !== null && top >= 60 && top <= 140
      },
      { timeout: 4_000 },
    )
    .toBe(true)
}

export function expectNoBlockingSignals(signals: PageSignals) {
  expect(
    signals.apiRequests.filter((request) => !request.endsWith('/api/health')),
  ).toEqual([])
  expect(signals.pageErrors).toEqual([])
  expect(signals.consoleErrors).toEqual([])
}
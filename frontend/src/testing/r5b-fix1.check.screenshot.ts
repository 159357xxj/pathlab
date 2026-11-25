// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-25，R5B-fix1
// R5B-fix1 浏览器自查：总结页卡片滚动/页脚避让、遮挡型 unsure 文案、
// 总结三档分数文案。保留原 R5B 四项浏览器自查，不改动原测试。
import { expect, test, type Locator, type Page } from '@playwright/test'

import {
  answer,
  answerAndNext,
  completeSample01Correctly,
  goNext,
  loadPractice,
} from './r5bHelpers'

async function scrollToBottom(page: Page) {
  await page.evaluate(() => {
    window.scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: 'instant',
    })
  })
  await page.waitForTimeout(200)
  const info = await page.evaluate(() => ({
    y: window.scrollY,
    max: document.documentElement.scrollHeight - window.innerHeight,
  }))
  expect(Math.abs(info.y - info.max)).toBeLessThanOrEqual(1)
}

async function expectCardAboveFooter(page: Page, detail: Locator) {
  const footerBox = await page.getByRole('contentinfo').boundingBox()
  if (!footerBox) {
    throw new Error('找不到固定页脚')
  }
  const card = detail.locator('[data-testid="knowledge-card"]')
  await expect(card).toBeVisible()
  const cardBox = await card.boundingBox()
  if (!cardBox) {
    throw new Error('找不到展开的知识点卡片')
  }
  expect(cardBox.y).toBeGreaterThanOrEqual(-0.5)
  expect(cardBox.y + cardBox.height).toBeLessThanOrEqual(footerBox.y + 0.5)

  const textRects = await card.evaluate((element) => {
    return Array.from(element.querySelectorAll('h3, p, a')).flatMap((node) => {
      const range = document.createRange()
      range.selectNodeContents(node)
      const rect = range.getBoundingClientRect()
      if (rect.width === 0 && rect.height === 0) {
        return []
      }
      return [
        {
          text: (node.textContent ?? '').trim().slice(0, 24),
          top: rect.top,
          bottom: rect.bottom,
        },
      ]
    })
  })
  expect(textRects.length).toBeGreaterThan(0)
  for (const rect of textRects) {
    expect(rect.top, `“${rect.text}”顶部不能跑出视口`).toBeGreaterThanOrEqual(-0.5)
    expect(
      rect.bottom,
      `“${rect.text}”底部不能被页脚遮住`,
    ).toBeLessThanOrEqual(footerBox.y + 0.5)
  }

  const link = detail.getByTestId('knowledge-card-learn-link')
  await expect(link).toBeVisible()
  const linkBox = await link.boundingBox()
  if (!linkBox) {
    throw new Error('找不到“去教学页看详细讲解”链接')
  }
  expect(linkBox.y + linkBox.height).toBeLessThanOrEqual(footerBox.y + 0.5)
  const linkHit = await page.evaluate(
    ({ x, y }) =>
      Boolean(
        document
          .elementFromPoint(x, y)
          ?.closest('[data-testid="knowledge-card-learn-link"]'),
      ),
    {
      x: linkBox.x + linkBox.width / 2,
      y: linkBox.y + linkBox.height / 2,
    },
  )
  expect(linkHit).toBe(true)
}

test('R5B-fix1 总结页展开卡片滚到底，正文与讲解链接不被页脚遮挡', async ({
  page,
}) => {
  for (const viewport of [
    { width: 1366, height: 768 },
    { width: 1920, height: 1080 },
  ]) {
    await page.setViewportSize(viewport)
    await completeSample01Correctly(page)
    const detail = page.getByTestId('practice-summary-card-detail')

    await page.getByTestId('practice-summary-card-unknown-class').click()
    await expect(detail).toBeVisible()
    await scrollToBottom(page)
    await expectCardAboveFooter(page, detail)

    await page.getByTestId('practice-summary-card-missed').click()
    await expect(detail).toBeVisible()
    await scrollToBottom(page)
    await expectCardAboveFooter(page, detail)

    await detail.locator('[data-testid="knowledge-card-close"]').click()
    await expect(detail).toHaveCount(0)
    await page.getByTestId('practice-summary-card-unknown-class').click()
    await expect(detail).toBeVisible()
    await scrollToBottom(page)
    await expectCardAboveFooter(page, detail)

    // 胶囊本身也可以再次点击收起，再点一次重新展开。
    await page.getByTestId('practice-summary-card-unknown-class').click()
    await expect(detail).toHaveCount(0)
    await page.getByTestId('practice-summary-card-unknown-class').click()
    await expect(detail).toBeVisible()
  }
})

test('R5B-fix1 遮挡型 unsure 使用案例备注，不写成接地点在外', async ({
  page,
}) => {
  await page.route('**/samples/sample-01.json', async (route) => {
    const response = await route.fetch()
    const body = await response.json()
    body.groundTruth = body.groundTruth.map(
      (item: { id: string; occupies: string; note: string }) =>
        item.id === 'g1'
          ? {
              ...item,
              occupies: 'unsure',
              note: '接地点被遮挡，无法确认是否在盲道内，需要人工复核。',
            }
          : item,
    )
    await route.fulfill({ response, json: body })
  })

  await loadPractice(page, 'sample-01')
  await answerAndNext(page, 1)
  await answer(page, 3)
  const feedback = page.getByTestId('practice-feedback')
  await expect(feedback).toContainText('接地点被遮挡，无法确认是否在盲道内')
  await expect(feedback).not.toContainText('压到盲道边缘')
  await expect(feedback).not.toContainText('接地点在外')
  await expect(page.getByTestId('practice-standard-answer')).toHaveText(
    '说不准',
  )
})

test('R5B-fix1 总结页低分分支使用 JSON 文案', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await loadPractice(page, 'sample-02')
  await answerAndNext(page, 1)
  await answerAndNext(page, 2)
  await answerAndNext(page, 2)
  await answerAndNext(page, 1)
  await answer(page, 4)
  await goNext(page)

  await expect(page.getByTestId('practice-score')).toHaveText('答对 1 / 5 题')
  await expect(page.getByTestId('practice-score-note')).toContainText(
    '先看看知识点卡片',
  )
})
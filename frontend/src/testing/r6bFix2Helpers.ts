// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R6B-fix2
/**
 * R6B-fix2 自查与截图共用：把“常规场景”和“临时模拟场景”彻底隔开。
 * 路由注册在 BrowserContext 上，用完就关掉整个 context，
 * 这样临时响应不可能漏到下一个分辨率或下一张常规截图里。
 */
import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test'

export const BASE_URL = 'http://localhost:5173'

/** 常规与临时场景各开一个独立 context，互不共享路由和页面状态。 */
export async function openScene(
  browser: Browser,
  viewport: { width: number; height: number },
): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ baseURL: BASE_URL, viewport })
  const page = await context.newPage()
  return { context, page }
}

export interface TempSceneSetup {
  firstCaseId: string
  secondCaseId: string
  cardId: string
}

/**
 * 只在这个 context 内拦截：把 sample-01 复制成临时 sample-03（同为 unknown_class）。
 * 路由在 context 上注册，不会影响其它 context。
 */
export async function mockSameTypeCaseInContext(
  context: BrowserContext,
): Promise<TempSceneSetup> {
  const indexResponse = await context.request.get('/samples/index.json')
  expect(indexResponse.ok()).toBe(true)
  const index = (await indexResponse.json()) as Array<Record<string, unknown>>
  const sampleResponse = await context.request.get('/samples/sample-01.json')
  expect(sampleResponse.ok()).toBe(true)
  const sample01 = (await sampleResponse.json()) as Record<string, unknown>

  const firstCaseId = 'sample-01'
  const secondCaseId = 'sample-03'
  const cardId = 'unknown-class'
  const title = '同类错误的第二个案例（临时验证）'
  const description =
    '临时验证：与 sample-01 的错误类型相同，用来检查知识点卡片的展开是否按案例隔离。'

  const sample03 = {
    ...sample01,
    id: secondCaseId,
    title,
    description,
    featured: false,
    errorCase: 'unknown_class',
    errorExplanation:
      '临时验证用：这条说明由测试临时注入，不是真实案例，也不代表模型这次的输出。',
  }
  const index03 = {
    ...index.find((entry) => entry.id === firstCaseId),
    id: secondCaseId,
    title,
    description,
    featured: false,
    errorCase: 'unknown_class',
    thumbnail: 'sample-01.jpg',
  }

  await context.route('**/samples/sample-03.json', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(sample03),
    }),
  )
  await context.route('**/samples/index.json', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([index[0], index03, ...index.slice(1)]),
    }),
  )

  return { firstCaseId, secondCaseId, cardId }
}

/** 读案例列表里每张卡片的 data-testid 与错误类型，用来核对来源和顺序。 */
export async function readCaseList(page: Page) {
  const list = page.getByTestId('error-case-list')
  await expect(list).toBeVisible()
  const cards = list.locator('li')
  const count = await cards.count()
  const rows: Array<{ testId: string | null; errorCase: string | null }> = []
  for (let index = 0; index < count; index += 1) {
    const card = cards.nth(index)
    rows.push({
      testId: await card.getAttribute('data-testid'),
      errorCase: await card.getAttribute('data-error-case'),
    })
  }
  return { count, rows }
}

/** 常规场景的前置条件：正好两例、顺序固定、没有任何临时来源。 */
export async function expectNormalErrorCases(page: Page) {
  const list = page.getByTestId('error-case-list')
  await expect(list).toBeVisible()
  const { count, rows } = await readCaseList(page)
  expect(count, `常规场景应只有 2 个真实示例，实际 ${count} 个`).toBe(2)
  expect(rows).toEqual([
    { testId: 'error-case-sample-01', errorCase: 'unknown_class' },
    { testId: 'error-case-sample-02', errorCase: 'false_positive' },
  ])
  await expect(page.getByTestId('error-case-sample-03')).toHaveCount(0)
  await expect(list).not.toContainText('临时验证')
}

/** 临时场景的前置条件：三例、顺序 [01, 03, 02]，并且有“临时验证”来源标识。 */
export async function expectTempErrorCases(page: Page) {
  const list = page.getByTestId('error-case-list')
  await expect(list).toBeVisible()
  const { count, rows } = await readCaseList(page)
  expect(count, `临时场景应有 3 个案例，实际 ${count} 个`).toBe(3)
  expect(rows).toEqual([
    { testId: 'error-case-sample-01', errorCase: 'unknown_class' },
    { testId: 'error-case-sample-03', errorCase: 'unknown_class' },
    { testId: 'error-case-sample-02', errorCase: 'false_positive' },
  ])
  await expect(page.getByTestId('error-case-sample-03')).toContainText('临时验证')
}
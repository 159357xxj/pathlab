// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R6B-fix1
// R6B-fix1 自查与截图共用：用临时模拟响应造出“两个同类型案例”，不改真实示例文件。
import { expect, type Page } from '@playwright/test'

export interface SameTypeCaseSetup {
  firstCaseId: string
  secondCaseId: string
  cardId: string
}

/**
 * 拦截 /samples/index.json 和 /samples/sample-03.json，
 * 把 sample-01 复制成一个同样标 unknown_class 的临时案例。
 * 只在本页面的路由层生效，不写磁盘、不改真实示例。
 */
export async function mockSameTypeCase(page: Page): Promise<SameTypeCaseSetup> {
  const indexResponse = await page.request.get('/samples/index.json')
  expect(indexResponse.ok()).toBe(true)
  const index = (await indexResponse.json()) as Array<Record<string, unknown>>
  const sampleResponse = await page.request.get('/samples/sample-01.json')
  expect(sampleResponse.ok()).toBe(true)
  const sample01 = (await sampleResponse.json()) as Record<string, unknown>

  const firstCaseId = 'sample-01'
  const secondCaseId = 'sample-03'
  const cardId = 'unknown-class'
  const title = '同类错误的第二个案例（临时验证）'
  const description = '临时验证：与 sample-01 的错误类型相同，用来检查知识点卡片的展开是否按案例隔离。'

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

  await page.route('**/samples/sample-03.json', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(sample03),
    }),
  )
  await page.route('**/samples/index.json', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      // 把临时案例排在 sample-01 后面，两个同类型案例在列表里相邻，便于截图对比。
      body: JSON.stringify([index[0], index03, ...index.slice(1)]),
    }),
  )

  return { firstCaseId, secondCaseId, cardId }
}
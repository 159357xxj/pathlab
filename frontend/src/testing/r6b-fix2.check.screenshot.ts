// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R6B-fix2
// R6B-fix2 浏览器自查：证明“临时模拟场景”不会串到常规场景。
// 覆盖两条路径：①换独立 context 后常规页只有真实两例；②同一页面撤销路由并重新加载后也回到两例。
// 全程只读本地示例，不启动后端，不改真实示例 JSON。
import { expect, test } from '@playwright/test'

import { expectNoBlockingSignals, watchSignals } from './r6aHelpers'
import { loadLearnAt } from './r6bHelpers'
import {
  expectNormalErrorCases,
  expectTempErrorCases,
  mockSameTypeCaseInContext,
  openScene,
} from './r6bFix2Helpers'

test('截图场景隔离：临时路由不会串进常规错误案例列表', async ({ browser }) => {
  const viewport = { width: 1920, height: 1080 }

  // 临时场景：只在自己的 context 里装路由。
  const temp = await openScene(browser, viewport)
  const tempSignals = watchSignals(temp.page)
  await mockSameTypeCaseInContext(temp.context)
  await loadLearnAt(temp.page, 'errors')
  await expectTempErrorCases(temp.page)

  // 独立 context：路由不存在，列表回到真实两例。
  const clean = await openScene(browser, viewport)
  const cleanSignals = watchSignals(clean.page)
  await loadLearnAt(clean.page, 'errors')
  await expectNormalErrorCases(clean.page)
  expectNoBlockingSignals(cleanSignals)

  // 同一页面里撤销路由并真正重新加载，也应回到真实两例（这是另一种可用的隔离做法）。
  // 路由注册在 context 上，所以要在 context 上撤销；只 goto 同一个 /learn#errors 只改 hash，必须 reload。
  await temp.context.unrouteAll({ behavior: 'wait' })
  await temp.page.reload({ waitUntil: 'networkidle' })
  await expectNormalErrorCases(temp.page)
  expectNoBlockingSignals(tempSignals)

  await temp.context.close()
  await clean.context.close()
})

test('常规场景前置条件：两种分辨率都是干净的真实两例', async ({ browser }) => {
  for (const viewport of [
    { width: 1366, height: 768 },
    { width: 1920, height: 1080 },
  ]) {
    const scene = await openScene(browser, viewport)
    const signals = watchSignals(scene.page)
    await loadLearnAt(scene.page, 'errors')
    await expectNormalErrorCases(scene.page)
    // 五种错误类型仍是“两有案例、三灰色”。
    await expect(scene.page.getByTestId('error-type-list').locator('li')).toHaveCount(5)
    await expect(scene.page.getByTestId('error-type-unknown_class')).toHaveAttribute(
      'data-has-case',
      'true',
    )
    await expect(scene.page.getByTestId('error-type-false_positive')).toHaveAttribute(
      'data-has-case',
      'true',
    )
    await expect(scene.page.getByTestId('error-type-missed')).toHaveAttribute(
      'data-has-case',
      'false',
    )
    expectNoBlockingSignals(signals)
    await scene.context.close()
  }
})
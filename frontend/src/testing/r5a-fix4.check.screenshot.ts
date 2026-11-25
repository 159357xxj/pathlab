// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-25，R5A-fix4
// R5A-fix4 浏览器自查：“教学示意”标签在混合/双后备布局、折叠、展开和切换
// 目标标签时都完整可见，不与卡片组重叠，文字中心不被任何叠层盖住。
import { expect, test, type Page } from '@playwright/test'

import { boxesOverlap, groupForTarget, loadFix3Variant } from './r5aFix3Helpers'

const viewports = [
  { width: 1366, height: 768 },
  { width: 1920, height: 1080 },
]
const variants = ['auditMixed', 'normalMixed', 'multi'] as const

async function expectTeachingTagClear(
  page: Page,
  viewport: { width: number; height: number },
) {
  const tag = page.getByTestId('teaching-schematic-tag')
  await expect(tag).toBeVisible()
  await expect(tag).toContainText('教学示意 · 占位示例')
  const tagBox = await tag.boundingBox()
  if (!tagBox) {
    throw new Error('找不到教学示意标签位置')
  }

  expect(tagBox.x).toBeGreaterThanOrEqual(0)
  expect(tagBox.y).toBeGreaterThanOrEqual(0)
  expect(tagBox.x + tagBox.width).toBeLessThanOrEqual(viewport.width)
  expect(tagBox.y + tagBox.height).toBeLessThanOrEqual(viewport.height)

  const fullTextVisible = await tag.evaluate(
    (element) =>
      element.scrollWidth <= element.clientWidth + 1 &&
      element.scrollHeight <= element.clientHeight + 1,
  )
  expect(fullTextVisible).toBe(true)

  const groups = await page
    .getByTestId('knowledge-card-group')
    .evaluateAll((elements) =>
      elements.map((element) => element.getBoundingClientRect().toJSON()),
    )
  for (const group of groups) {
    expect(boxesOverlap(tagBox, group), '教学示意标签不能被卡片组覆盖').toBe(
      false,
    )
  }

  const centerHitsTag = await page.evaluate(
    ({ x, y }) =>
      Boolean(
        document
          .elementFromPoint(x, y)
          ?.closest('[data-testid="teaching-schematic-tag"]'),
      ),
    { x: tagBox.x + tagBox.width / 2, y: tagBox.y + tagBox.height / 2 },
  )
  expect(centerHitsTag).toBe(true)
}

async function expandActiveOrNormalGroup(
  page: Page,
  targetId?: string,
) {
  const group = targetId
    ? groupForTarget(page, targetId)
    : page.getByTestId('knowledge-card-group').first()
  const toggle = group.getByTestId('knowledge-card-toggle')
  if ((await toggle.count()) > 0) {
    await toggle.click()
  } else {
    await group.getByTestId('knowledge-card-pill').first().click()
  }
  await expect(
    page.locator('[data-testid="knowledge-card"][data-expanded="true"]'),
  ).toHaveCount(1)
}

test('R5A-fix4 教学示意标签在混合/后备布局各状态下完整可见', async ({
  page,
}) => {
  for (const viewport of viewports) {
    await page.setViewportSize(viewport)
    for (const variant of variants) {
      await loadFix3Variant(page, variant)
      await expectTeachingTagClear(page, viewport)

      await expandActiveOrNormalGroup(page)
      await expectTeachingTagClear(page, viewport)

      const tabs = page.getByTestId('knowledge-card-tab')
      if ((await tabs.count()) > 1) {
        await tabs.nth(1).click()
        await expectTeachingTagClear(page, viewport)
        await expandActiveOrNormalGroup(page, 'gt-g3')
        await expectTeachingTagClear(page, viewport)
      }
    }
  }
})
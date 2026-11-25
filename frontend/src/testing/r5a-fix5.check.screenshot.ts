// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-25，R5A-fix5
// R5A-fix5 浏览器自查：教学示意标签回到示意图左上角，在三种混合/后备布局
// 和折叠、展开、切换标签状态下都完整可见且不被卡片、目标或控件叠住。
import { expect, test, type Page } from '@playwright/test'

import { boxesOverlap, groupForTarget, loadFix3Variant } from './r5aFix3Helpers'

const viewports = [
  { width: 1366, height: 768 },
  { width: 1920, height: 1080 },
]
const variants = ['auditMixed', 'normalMixed', 'multi'] as const

async function expectTeachingTagAtTopLeft(
  page: Page,
  viewport: { width: number; height: number },
) {
  const tag = page.getByTestId('teaching-schematic-tag')
  const dropzone = page.getByTestId('canvas-dropzone')
  await expect(tag).toBeVisible()
  await expect(tag).toContainText('教学示意 · 占位示例，待替换为真实照片')

  const [tagBox, dropzoneBox] = await Promise.all([
    tag.boundingBox(),
    dropzone.boundingBox(),
  ])
  if (!tagBox || !dropzoneBox) {
    throw new Error('找不到教学示意标签或画布外框')
  }
  expect(tagBox.x).toBeGreaterThanOrEqual(dropzoneBox.x)
  expect(tagBox.y).toBeGreaterThanOrEqual(dropzoneBox.y)
  expect(tagBox.x + tagBox.width).toBeLessThanOrEqual(
    dropzoneBox.x + dropzoneBox.width,
  )
  expect(tagBox.y + tagBox.height).toBeLessThanOrEqual(
    dropzoneBox.y + dropzoneBox.height,
  )
  expect(tagBox.x - dropzoneBox.x).toBeLessThanOrEqual(24)
  expect(tagBox.y - dropzoneBox.y).toBeLessThanOrEqual(24)
  expect(tagBox.x + tagBox.width).toBeLessThanOrEqual(viewport.width)
  expect(tagBox.y + tagBox.height).toBeLessThanOrEqual(viewport.height)

  const fullTextVisible = await tag.evaluate(
    (element) =>
      element.scrollWidth <= element.clientWidth + 1 &&
      element.scrollHeight <= element.clientHeight + 1,
  )
  expect(fullTextVisible).toBe(true)

  const overlays = await page
    .locator(
      '[data-testid="knowledge-card-group"], [data-testid="missed-answer-box"], [data-testid="region-chip-1"]',
    )
    .evaluateAll((elements) =>
      elements.map((element) => element.getBoundingClientRect().toJSON()),
    )
  for (const overlay of overlays) {
    expect(
      boxesOverlap(tagBox, overlay),
      '教学示意标签不能与卡片组、目标框或目标操作控件交叠',
    ).toBe(false)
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

async function expandActiveOrNormalGroup(page: Page, targetId?: string) {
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

test('R5A-fix5 教学示意标签在三种布局各状态下位于左上角且不被遮挡', async ({
  page,
}) => {
  for (const viewport of viewports) {
    await page.setViewportSize(viewport)
    for (const variant of variants) {
      await loadFix3Variant(page, variant)
      await expectTeachingTagAtTopLeft(page, viewport)

      await expandActiveOrNormalGroup(page)
      await expectTeachingTagAtTopLeft(page, viewport)

      const tabs = page.getByTestId('knowledge-card-tab')
      if ((await tabs.count()) > 1) {
        await tabs.nth(1).click()
        await expectTeachingTagAtTopLeft(page, viewport)
        await expandActiveOrNormalGroup(page, 'gt-g3')
        await expectTeachingTagAtTopLeft(page, viewport)
      }
    }
  }
})
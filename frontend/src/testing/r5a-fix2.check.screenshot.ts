// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-24，R5A-fix2；修改：R5A-fix3 2026-11-24
// R5A-fix2 浏览器自查：后备卡片按目标和视口进入左侧停靠栏；
// 原例、左扩、全宽、多目标在两分辨率下都用真实鼠标操作且不压目标。
import { expect, test, type Page } from '@playwright/test'

import {
  boxesOverlap,
  fallbackTargetIds,
  groupForTarget,
  loadFallbackVariant,
  targetBoxFor,
  type FallbackVariant,
} from './r5aFix2Helpers'

const viewports = [
  { width: 1366, height: 768 },
  { width: 1920, height: 1080 },
]

async function targetBoxes(page: Page, targetIds: string[]) {
  const boxes = new Map<string, { x: number; y: number; width: number; height: number }>()
  for (const id of targetIds) {
    const box = await targetBoxFor(page, id).boundingBox()
    if (!box) {
      throw new Error(`找不到 ${id} 的标准框位置`)
    }
    boxes.set(id, box)
  }
  return boxes
}

async function expectVisibleGroupsClear(
  page: Page,
  targetIds: string[],
  viewport: { width: number; height: number },
) {
  const targets = await targetBoxes(page, targetIds)
  const groups = await page
    .getByTestId('knowledge-card-group')
    .evaluateAll((elements) =>
      elements.map((element) => ({
        id: element.getAttribute('data-target-id') ?? '',
        box: element.getBoundingClientRect().toJSON(),
      })),
    )
  for (const group of groups) {
    expect(group.box.x).toBeGreaterThanOrEqual(0)
    expect(group.box.y).toBeGreaterThanOrEqual(0)
    expect(group.box.x + group.box.width).toBeLessThanOrEqual(viewport.width)
    expect(group.box.y + group.box.height).toBeLessThanOrEqual(viewport.height)
    for (const target of targets.values()) {
      expect(
        boxesOverlap(group.box, target),
        `${group.id} 不应压住任何目标框`,
      ).toBe(false)
    }
  }
  for (let index = 0; index < groups.length; index += 1) {
    for (let other = index + 1; other < groups.length; other += 1) {
      expect(
        boxesOverlap(groups[index].box, groups[other].box),
        '可见卡片组必须彼此分开',
      ).toBe(false)
    }
  }
}

async function expectOnlyOneExpanded(page: Page) {
  await expect(
    page.locator('[data-testid="knowledge-card"][data-expanded="true"]'),
  ).toHaveCount(1)
}

test('R5A-fix2 单组后备：原例、左扩、全宽在两分辨率都完整可点', async ({
  page,
}) => {
  const variants: FallbackVariant[] = ['original', 'left', 'full']
  for (const viewport of viewports) {
    await page.setViewportSize(viewport)
    for (const variant of variants) {
      await loadFallbackVariant(page, variant)
      await expectVisibleGroupsClear(page, fallbackTargetIds(variant), viewport)

      const group = groupForTarget(page, 'gt-g2')
      await expect(group.getByTestId('knowledge-card-fallback-note')).toContainText(
        '画布空间不足',
      )
      await group.getByTestId('knowledge-card-toggle').click()
      await expectOnlyOneExpanded(page)
      const expanded = group.locator(
        '[data-testid="knowledge-card"][data-expanded="true"]',
      )
      await expect(expanded).toContainText('YOLO11n 用 COCO 数据集训练')
      await expectVisibleGroupsClear(page, fallbackTargetIds(variant), viewport)
      await expect(group.getByTestId('knowledge-card-learn-link')).toBeVisible()
    }
  }
})

test('R5A-fix2 多目标：目标标签可切换，两组都能鼠标展开且只展开一张', async ({
  page,
}) => {
  for (const viewport of viewports) {
    await page.setViewportSize(viewport)
    await loadFallbackVariant(page, 'multi')
    const targetIds = fallbackTargetIds('multi')
    await expectVisibleGroupsClear(page, targetIds, viewport)

    const tabs = page.getByTestId('knowledge-card-tab')
    await expect(tabs).toHaveCount(2)
    await expect(tabs.nth(0)).toContainText('停靠 1')
    await expect(tabs.nth(1)).toContainText('停靠 2')

    // 切到第二组并鼠标展开；第二组不能被第一组盖住。
    await tabs.nth(1).click()
    await expect(
      page.locator('[data-testid="knowledge-card-group"][data-card-active="true"]'),
    ).toHaveAttribute('data-target-id', 'gt-g3')
    const group3 = groupForTarget(page, 'gt-g3')
    await group3.getByTestId('knowledge-card-toggle').click()
    await expectOnlyOneExpanded(page)
    await expect(
      group3.locator('[data-testid="knowledge-card"][data-expanded="true"]'),
    ).toContainText('YOLO11n 用 COCO 数据集训练')
    await expectVisibleGroupsClear(page, targetIds, viewport)

    // 关闭第二组展开卡；若第一组仍是后备项则用标签切回，否则它已作为
    // 普通内嵌组显示在画布内。两条路径都再次鼠标展开第一组。
    await group3
      .locator('[data-testid="knowledge-card"][data-expanded="true"]')
      .getByTestId('knowledge-card-close')
      .click()
    await expect(
      page.locator('[data-testid="knowledge-card"][data-expanded="true"]'),
    ).toHaveCount(0)
    const remainingTabs = page.getByTestId('knowledge-card-tab')
    if ((await remainingTabs.count()) > 0) {
      await remainingTabs.nth(0).click()
    }
    const group2 = groupForTarget(page, 'gt-g2')
    await expect(group2).toBeVisible()
    await group2.getByTestId('knowledge-card-toggle').click()
    await expectOnlyOneExpanded(page)
    await expectVisibleGroupsClear(page, targetIds, viewport)
    await group2
      .locator('[data-testid="knowledge-card"][data-expanded="true"]')
      .getByTestId('knowledge-card-close')
      .click()
    await expect(
      page.locator('[data-testid="knowledge-card"][data-expanded="true"]'),
    ).toHaveCount(0)
  }
})
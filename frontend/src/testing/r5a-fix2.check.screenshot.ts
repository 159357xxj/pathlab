// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-24，R5A-fix2
// R5A-fix2 浏览器自查：后备卡片按目标和视口进入左侧窄栏，多组向上错开；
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

async function groupAndTargetBoxes(page: Page, targetIds: string[]) {
  const groups = new Map<string, NonNullable<Awaited<ReturnType<ReturnType<typeof groupForTarget>['boundingBox']>>>>()
  const targets = new Map<string, NonNullable<Awaited<ReturnType<ReturnType<typeof targetBoxFor>['boundingBox']>>>>()
  for (const id of targetIds) {
    const [groupBox, targetBox] = await Promise.all([
      groupForTarget(page, id).boundingBox(),
      targetBoxFor(page, id).boundingBox(),
    ])
    if (!groupBox || !targetBox) {
      throw new Error(`找不到 ${id} 的卡片或目标位置`)
    }
    groups.set(id, groupBox)
    targets.set(id, targetBox)
  }
  return { groups, targets }
}

async function expectGroupsClear(
  page: Page,
  targetIds: string[],
  viewport: { width: number; height: number },
) {
  const { groups, targets } = await groupAndTargetBoxes(page, targetIds)
  for (const [id, group] of groups) {
    expect(group.x).toBeGreaterThanOrEqual(0)
    expect(group.y).toBeGreaterThanOrEqual(0)
    expect(group.x + group.width).toBeLessThanOrEqual(viewport.width)
    expect(group.y + group.height).toBeLessThanOrEqual(viewport.height)
    for (const target of targets.values()) {
      expect(boxesOverlap(group, target), `${id} 不应压住目标框`).toBe(false)
    }
  }
  const values = [...groups.values()]
  for (let index = 0; index < values.length; index += 1) {
    for (let other = index + 1; other < values.length; other += 1) {
      expect(
        boxesOverlap(values[index], values[other]),
        '每个停靠组必须彼此分开',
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
      await expectGroupsClear(page, fallbackTargetIds(variant), viewport)

      const group = groupForTarget(page, 'gt-g2')
      await expect(group.getByTestId('knowledge-card-fallback-note')).toContainText(
        '画布空间不足',
      )
      const toggle = group.getByTestId('knowledge-card-toggle')
      const before = await group.boundingBox()
      await toggle.click()
      await expectOnlyOneExpanded(page)
      const expanded = group.locator(
        '[data-testid="knowledge-card"][data-expanded="true"]',
      )
      await expect(expanded).toContainText('YOLO11n 用 COCO 数据集训练')
      const after = await group.boundingBox()
      if (!before || !after) {
        throw new Error('找不到卡片组位置')
      }
      await expectGroupsClear(page, fallbackTargetIds(variant), viewport)
      await expect(group.getByTestId('knowledge-card-learn-link')).toBeVisible()
    }
  }
})

test('R5A-fix2 多目标：两组错开、都能用鼠标展开和关闭，且只展开一张', async ({
  page,
}) => {
  for (const viewport of viewports) {
    await page.setViewportSize(viewport)
    await loadFallbackVariant(page, 'multi')
    const targetIds = fallbackTargetIds('multi')
    await expectGroupsClear(page, targetIds, viewport)

    const group2 = groupForTarget(page, 'gt-g2')
    const group3 = groupForTarget(page, 'gt-g3')

    // 展开第一组；第二组必须仍可点击，不能被第一组盖住。
    await group2.getByTestId('knowledge-card-toggle').click()
    await expectOnlyOneExpanded(page)
    await expectGroupsClear(page, targetIds, viewport)

    await group3.getByTestId('knowledge-card-pill').first().click()
    await expectOnlyOneExpanded(page)
    await expect(
      group3.locator('[data-testid="knowledge-card"][data-expanded="true"]'),
    ).toContainText('YOLO11n 用 COCO 数据集训练')
    await expectGroupsClear(page, targetIds, viewport)

    // 关闭第二组当前展开卡片；之后第一组应恢复为可操作卡片。
    await group3
      .locator('[data-testid="knowledge-card"][data-expanded="true"]')
      .getByTestId('knowledge-card-close')
      .click()
    await expect(
      page.locator('[data-testid="knowledge-card"][data-expanded="true"]'),
    ).toHaveCount(0)
    await group2.getByTestId('knowledge-card-toggle').click()
    await expectOnlyOneExpanded(page)
    await group2
      .locator('[data-testid="knowledge-card"][data-expanded="true"]')
      .getByTestId('knowledge-card-close')
      .click()
    await expect(
      page.locator('[data-testid="knowledge-card"][data-expanded="true"]'),
    ).toHaveCount(0)

    // 两组剩余的卡片也能关闭；关闭空组后组本身消失，不会留下空壳挡住画布。
    await group2.getByTestId('knowledge-card-close').click()
    await expect(group2).toHaveCount(0)
    await group3.getByTestId('knowledge-card-close').click()
    await expect(group3).toHaveCount(0)
    await expect(page.getByTestId('knowledge-card-layer')).toHaveCount(0)
    await expectGroupsClear(page, [], viewport)
  }
})
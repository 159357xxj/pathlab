// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-24，R5A-fix3
// R5A-fix3 浏览器自查：混合普通/后备卡片同时避让所有目标；
// 双后备目标通过停靠切换区访问；后备卡片不遮挡工具栏、图层开关和 region-chip。
import { expect, test, type Page } from '@playwright/test'

import {
  boxesOverlap,
  fix3TargetIds,
  groupForTarget,
  loadFix3Variant,
  targetBoxFor,
} from './r5aFix3Helpers'

const viewports = [
  { width: 1366, height: 768 },
  { width: 1920, height: 1080 },
]

async function targetBoxes(page: Page, targetIds: string[]) {
  const boxes = new Map<string, { x: number; y: number; width: number; height: number }>()
  for (const id of targetIds) {
    const box = await targetBoxFor(page, id).boundingBox()
    if (!box) {
      throw new Error(`找不到 ${id} 的标准目标框`)
    }
    boxes.set(id, box)
  }
  return boxes
}

async function visibleGroups(page: Page) {
  return page.getByTestId('knowledge-card-group').evaluateAll((elements) =>
    elements.map((element) => ({
      id: element.getAttribute('data-target-id') ?? '',
      fallback: element.getAttribute('data-card-fallback') === 'true',
      box: element.getBoundingClientRect().toJSON(),
    })),
  )
}

async function expectLayoutClear(
  page: Page,
  targetIds: string[],
  viewport: { width: number; height: number },
) {
  const targets = await targetBoxes(page, targetIds)
  const groups = await visibleGroups(page)
  expect(groups.length).toBeGreaterThan(0)
  for (const group of groups) {
    expect(group.box.x).toBeGreaterThanOrEqual(0)
    expect(group.box.y).toBeGreaterThanOrEqual(0)
    expect(group.box.x + group.box.width).toBeLessThanOrEqual(viewport.width)
    expect(group.box.y + group.box.height).toBeLessThanOrEqual(viewport.height)
    for (const target of targets.values()) {
      expect(
        boxesOverlap(group.box, target),
        `${group.id} 不应压住任何标准目标`,
      ).toBe(false)
    }
  }
  for (let index = 0; index < groups.length; index += 1) {
    for (let other = index + 1; other < groups.length; other += 1) {
      expect(
        boxesOverlap(groups[index].box, groups[other].box),
        '可见卡片组不能互相覆盖',
      ).toBe(false)
    }
  }
}

async function expectOnlyOneExpanded(page: Page) {
  await expect(
    page.locator('[data-testid="knowledge-card"][data-expanded="true"]'),
  ).toHaveCount(1)
}

async function controlBoxes(page: Page) {
  const original = page.getByRole('switch', { name: '原图' })
  const blindPath = page.getByRole('switch', { name: '盲道区域' })
  const region = page.getByTestId('region-chip-1')
  const [originalBox, blindPathBox, regionBox] = await Promise.all([
    original.boundingBox(),
    blindPath.boundingBox(),
    region.boundingBox(),
  ])
  if (!originalBox || !blindPathBox || !regionBox) {
    throw new Error('找不到画布控件位置')
  }
  return { original, blindPath, region, originalBox, blindPathBox, regionBox }
}

test('R5A-fix3 混合输入的两组都避让所有目标并可操作', async ({ page }) => {
  for (const viewport of viewports) {
    await page.setViewportSize(viewport)
    await loadFix3Variant(page, 'normalMixed')
    const targetIds = fix3TargetIds('normalMixed')
    await expectLayoutClear(page, targetIds, viewport)

    const group2 = groupForTarget(page, 'gt-g2')
    await group2.getByTestId('knowledge-card-toggle').click()
    await expectOnlyOneExpanded(page)
    await expectLayoutClear(page, targetIds, viewport)

    // 第二组在 1366 收到停靠切换区，在 1920 可能已作为正常内嵌组显示；
    // 两条路径都通过真实鼠标展开，不依赖页面坐标特判。
    const tabs = page.getByTestId('knowledge-card-tab')
    if ((await tabs.count()) > 1) {
      await tabs.nth(1).click()
    }
    const group3 = groupForTarget(page, 'gt-g3')
    const toggle3 = group3.getByTestId('knowledge-card-toggle')
    if ((await toggle3.count()) > 0) {
      await toggle3.click()
    } else {
      await group3.getByTestId('knowledge-card-pill').first().click()
    }
    await expectOnlyOneExpanded(page)
    await expect(
      group3.locator('[data-testid="knowledge-card"][data-expanded="true"]'),
    ).toContainText('YOLO11n 用 COCO 数据集训练')
    await expectLayoutClear(page, targetIds, viewport)
  }
})

test('R5A-fix3 复审混合目标：后备切换区两组均可操作，且不压任何目标', async ({
  page,
}) => {
  for (const viewport of viewports) {
    await page.setViewportSize(viewport)
    await loadFix3Variant(page, 'auditMixed')
    const targetIds = fix3TargetIds('auditMixed')
    const tabs = page.getByTestId('knowledge-card-tab')
    await expect(tabs).toHaveCount(2)
    await expectLayoutClear(page, targetIds, viewport)

    await tabs.nth(1).click()
    await expect(
      page.locator('[data-testid="knowledge-card-group"][data-card-active="true"]'),
    ).toHaveAttribute('data-target-id', 'gt-g3')
    await expectLayoutClear(page, targetIds, viewport)

    const active = page.locator(
      '[data-testid="knowledge-card-group"][data-card-active="true"]',
    )
    await active.getByTestId('knowledge-card-toggle').click()
    await expectOnlyOneExpanded(page)
    await expectLayoutClear(page, targetIds, viewport)
  }
})

test('R5A-fix3 双后备组不遮挡原图/盲道开关和 region-chip，原鼠标可点击', async ({
  page,
}) => {
  for (const viewport of viewports) {
    await page.setViewportSize(viewport)
    await loadFix3Variant(page, 'multi')
    const tabs = page.getByTestId('knowledge-card-tab')
    await expect(tabs).toHaveCount(2)
    await tabs.nth(1).click()
    const active = page.locator(
      '[data-testid="knowledge-card-group"][data-card-active="true"]',
    )
    await active.getByTestId('knowledge-card-toggle').click()
    await expectOnlyOneExpanded(page)

    const controls = await controlBoxes(page)
    for (const group of await visibleGroups(page)) {
      for (const control of [
        controls.originalBox,
        controls.blindPathBox,
        controls.regionBox,
      ]) {
        expect(
          boxesOverlap(group.box, control),
          '后备卡片不能遮住画布控件',
        ).toBe(false)
      }
    }

    const originalBefore =
      (await controls.original.getAttribute('aria-checked')) ?? 'false'
    await controls.original.click()
    await expect(controls.original).toHaveAttribute(
      'aria-checked',
      originalBefore === 'true' ? 'false' : 'true',
    )
    await controls.original.click()
    await expect(controls.original).toHaveAttribute('aria-checked', originalBefore)

    const pathBefore =
      (await controls.blindPath.getAttribute('aria-checked')) ?? 'false'
    await controls.blindPath.click()
    await expect(controls.blindPath).toHaveAttribute(
      'aria-checked',
      pathBefore === 'true' ? 'false' : 'true',
    )
    await controls.blindPath.click()
    await expect(controls.blindPath).toHaveAttribute('aria-checked', pathBefore)

    await expect(controls.region).toHaveAttribute('aria-pressed', 'false')
    await controls.region.click()
    await expect(controls.region).toHaveAttribute('aria-pressed', 'true')

    const hitsCard = await page.evaluate(
      ({ x, y }) =>
        Boolean(
          document
            .elementFromPoint(x, y)
            ?.closest('[data-testid="knowledge-card-group"]'),
        ),
      {
        x: controls.regionBox.x + controls.regionBox.width / 2,
        y: controls.regionBox.y + controls.regionBox.height / 2,
      },
    )
    expect(hitsCard).toBe(false)
  }
})
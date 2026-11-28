// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R3A；修改：R3A-fix1 2026-11-21；修改：R3A-fix2 2026-11-22；修改：R3B 2026-11-22；修改：R4A 2026-11-22；修改：R7 2026-11-28；修改：R7-fix1 2026-11-28
// R3A 交互自查（修复轮补齐）：
// 1) 单击间隔 100/300/500ms 的五点绘制不再自动闭合，双击只在同位置生效；
// 2) 逐一检查草稿顶点数、isDrawing 与最后的顶点数；
// 3) 起点闭合、完成按钮、自交拦截、Esc、撤销、删除选中、清除；
// 4) 教学页读取同一份当前案例；键盘可以重新选中并删除指定区域。
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, test, type Page } from '@playwright/test'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const FRONTEND_ROOT = path.resolve(HERE, '..', '..')
const PROJECT_ROOT = path.resolve(FRONTEND_ROOT, '..')

const SAMPLE_IMAGE = path.join(
  PROJECT_ROOT,
  'data',
  'raw_photos',
  '04_Blindengeleidestrook.jpg',
)
const EXIF_FIXTURE = path.join(
  FRONTEND_ROOT,
  'src',
  'lib',
  '__fixtures__',
  'exif-orientation-6.jpg',
)

async function uploadSample(page: Page) {
  await page.locator('input[type="file"]').setInputFiles(SAMPLE_IMAGE)
  await expect(page.getByTestId('detect-stage')).toHaveAttribute('data-image-ready', 'true')
}

async function stagePoint(page: Page, x: number, y: number) {
  const box = await page.getByTestId('detect-stage').boundingBox()
  if (!box) {
    throw new Error('找不到画布')
  }
  return { x: box.x + box.width * x, y: box.y + box.height * y, box }
}

/**
 * 按“原图坐标的比例”换算成页面坐标。
 * 区域列表出现或窗口缩放都会改变画布高度，必须每次重新读取图片显示矩形。
 */
async function imagePointOf(page: Page, fx: number, fy: number) {
  const stage = page.getByTestId('detect-stage')
  const box = await stage.boundingBox()
  const raw = await stage.getAttribute('data-image-rect')
  if (!box || !raw) {
    throw new Error('找不到画布的图片显示矩形')
  }
  const [offsetX, offsetY, width, height] = raw.split(',').map(Number)
  return { x: box.x + offsetX + width * fx, y: box.y + offsetY + height * fy }
}

async function clickImagePoint(page: Page, fx: number, fy: number, wait = 120) {
  const point = await imagePointOf(page, fx, fy)
  await page.mouse.click(point.x, point.y)
  await page.waitForTimeout(wait)
}

async function draftState(page: Page) {
  const stage = page.getByTestId('detect-stage')
  return {
    draft: Number(await stage.getAttribute('data-draft-count')),
    drawing: (await stage.getAttribute('data-is-drawing')) === 'true',
  }
}

async function clearAllRegions(page: Page) {
  const clear = page.getByRole('button', { name: '清除' })
  if (await clear.isEnabled()) {
    await clear.click()
    await page.getByRole('button', { name: '确认清除' }).click()
  }
  await expect(page.getByTestId('polygon-count')).toHaveText('0 个')
}

async function regionVertexCount(page: Page, index: number): Promise<number> {
  const chip = page.getByTestId(`region-chip-${index}`)
  await expect(chip).toBeVisible()
  return Number(await chip.getAttribute('data-vertex-count'))
}

/**
 * 按给定间隔连点 5 个不同位置，每步记录草稿数与绘制状态。
 * 返回 5 个点的坐标，便于随后用起点、双击或“完成”闭合。
 */
async function clickFivePoints(
  page: Page,
  delay: number,
  layout: Array<{ x: number; y: number }>,
) {
  await page.getByRole('button', { name: '画盲道' }).click()
  await expect(page.getByTestId('draw-hint')).toBeVisible()
  const points: Array<{ x: number; y: number }> = []

  for (let index = 0; index < layout.length; index += 1) {
    const point = await stagePoint(page, layout[index].x, layout[index].y)
    points.push(point)
    await page.mouse.click(point.x, point.y)
    const state = await draftState(page)
    expect(state.drawing, `第 ${index + 1} 次单击后应仍在绘制（间隔 ${delay}ms）`).toBe(true)
    expect(state.draft, `第 ${index + 1} 次单击后草稿顶点数（间隔 ${delay}ms）`).toBe(index + 1)
    if (index < layout.length - 1) {
      await page.waitForTimeout(delay)
    }
  }
  return points
}

const FIVE_POINT_LAYOUT = [
  { x: 0.44, y: 0.62 },
  { x: 0.5, y: 0.58 },
  { x: 0.56, y: 0.62 },
  { x: 0.56, y: 0.74 },
  { x: 0.46, y: 0.76 },
]

test.describe('PathLab R3A 交互自查', () => {
  test('EXIF Orientation=6 的测试图上传后显示为 600×800', async ({ page }) => {
    await page.goto('/detect', { waitUntil: 'networkidle' })
    await page.locator('input[type="file"]').setInputFiles(EXIF_FIXTURE)
    await expect(page.getByTestId('detect-stage')).toHaveAttribute('data-image-ready', 'true')
    await expect(page.getByText('600 × 800')).toBeVisible()

    const size = await page.evaluate(async () => {
      const response = await fetch('/src/lib/__fixtures__/exif-orientation-6.jpg')
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const image = new Image()
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve()
        image.onerror = () => reject(new Error('fixture load failed'))
        image.src = url
      })
      const result = { width: image.naturalWidth, height: image.naturalHeight }
      URL.revokeObjectURL(url)
      return result
    })
    expect(size).toEqual({ width: 600, height: 800 })
  })

  test('相离间隔的连点只加点，起点、双击与完成按钮都能闭合', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.goto('/detect', { waitUntil: 'networkidle' })
    await uploadSample(page)

    // 100ms：五次不同位置单击，必须逐点增加，不能在第 4 点自动闭合
    const fast = await clickFivePoints(page, 100, FIVE_POINT_LAYOUT)
    await page.mouse.click(fast[0].x, fast[0].y)
    let state = await draftState(page)
    expect(state.drawing, '点击起点后应结束绘制').toBe(false)
    expect(state.draft, '闭合后草稿应清空').toBe(0)
    await expect(page.getByTestId('polygon-count')).toHaveText('1 个')
    expect(await regionVertexCount(page, 1), '点击起点闭合后应保留 5 个顶点').toBe(5)
    await clearAllRegions(page)

    // 300ms：同样不能自动闭合，改用“完成”按钮闭合
    await clickFivePoints(page, 300, FIVE_POINT_LAYOUT)
    await page.getByRole('button', { name: '完成', exact: true }).click()
    state = await draftState(page)
    expect(state.drawing, '点“完成”后应结束绘制').toBe(false)
    await expect(page.getByTestId('polygon-count')).toHaveText('1 个')
    expect(await regionVertexCount(page, 1), '完成按钮闭合后应保留 5 个顶点').toBe(5)
    await clearAllRegions(page)

    // 500ms：在同位置真正双击闭合，双击前已有 5 个点，双击的那个位置成为第 6 点
    const slow = await clickFivePoints(page, 500, FIVE_POINT_LAYOUT)
    const sixth = await stagePoint(page, 0.4, 0.7)
    const beforeDouble = await draftState(page)
    expect(beforeDouble.draft).toBe(5)
    expect(beforeDouble.drawing).toBe(true)
    await page.mouse.dblclick(sixth.x, sixth.y, { delay: 60 })
    state = await draftState(page)
    expect(state.drawing, '同位置双击后应结束绘制').toBe(false)
    expect(state.draft).toBe(0)
    await expect(page.getByTestId('polygon-count')).toHaveText('1 个')
    expect(await regionVertexCount(page, 1), '双击闭合后应保留 6 个顶点').toBe(6)
    expect(slow.length).toBe(5)
    await clearAllRegions(page)

    // 真正双击三角形：先慢点两点，再在新位置双击，第二击不能被草稿圆点吃掉
    await page.getByRole('button', { name: '画盲道' }).click()
    const first = await stagePoint(page, 0.48, 0.2)
    await page.mouse.click(first.x, first.y)
    await page.waitForTimeout(500)
    const second = await stagePoint(page, 0.58, 0.2)
    await page.mouse.click(second.x, second.y)
    await page.waitForTimeout(500)
    let triangle = await draftState(page)
    expect(triangle.draft, '双击前应有两个草稿点').toBe(2)
    expect(triangle.drawing).toBe(true)
    const third = await stagePoint(page, 0.58, 0.36)
    await page.mouse.dblclick(third.x, third.y, { delay: 60 })
    triangle = await draftState(page)
    expect(triangle.drawing, '双击三角形应闭合').toBe(false)
    expect(triangle.draft).toBe(0)
    await expect(page.getByTestId('polygon-count')).toHaveText('1 个')
    expect(await regionVertexCount(page, 1), '双击三角形应有 3 个顶点').toBe(3)
  })

  test('上传校验、图层、自交拦截、Esc、撤销、删除选中和清除', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.goto('/detect', { waitUntil: 'networkidle' })

    await expect(page.getByRole('button', { name: '选择示例' }).first()).toBeEnabled()
    await expect(page.getByTestId('start-detect')).toBeDisabled()
    await expect(page.getByText('先上传一张盲道照片。')).toBeVisible()

    await page.locator('input[type="file"]').setInputFiles({
      name: 'not-an-image.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('hello pathlab'),
    })
    await expect(
      page.getByRole('alert').getByText('图片格式不支持，请选择 JPG 或 PNG 文件。'),
    ).toBeVisible()
    await page.getByRole('button', { name: '关闭提示' }).click()

    await page.locator('input[type="file"]').setInputFiles({
      name: 'too-big.jpg',
      mimeType: 'image/jpeg',
      buffer: Buffer.alloc(10 * 1024 * 1024 + 1),
    })
    await expect(
      page.getByRole('alert').getByText('图片超过 10MB，请压缩到 10MB 以内再上传。'),
    ).toBeVisible()
    await page.getByRole('button', { name: '关闭提示' }).click()

    await uploadSample(page)
    await expect(page.getByText('图片已载入')).toBeVisible()

    const blindPathSwitch = page.getByRole('switch', { name: '盲道区域' })
    await expect(blindPathSwitch).toHaveAttribute('aria-checked', 'true')
    await blindPathSwitch.click()
    await expect(blindPathSwitch).toHaveAttribute('aria-checked', 'false')
    await blindPathSwitch.click()
    await expect(blindPathSwitch).toHaveAttribute('aria-checked', 'true')

    const stage = page.getByTestId('detect-stage')
    const box = await stage.boundingBox()
    if (!box) {
      throw new Error('找不到画布')
    }

    // 绘制中加点导致边线交叉：这一步不生效（坐标按原图比例换算，列表出现后画布变矮也不会错位）
    await page.getByRole('button', { name: '画盲道' }).click()
    for (const [fx, fy] of [
      [0.3, 0.3],
      [0.45, 0.3],
      [0.45, 0.55],
      [0.3, 0.55],
    ]) {
      await clickImagePoint(page, fx, fy, 500)
    }
    let state = await draftState(page)
    expect(state.draft, '正常加点应记为第 4 个草稿点').toBe(4)
    await clickImagePoint(page, 0.4, 0.18)
    await expect(
      page.getByRole('alert').getByText('盲道区域的边线不能交叉'),
    ).toBeVisible()
    state = await draftState(page)
    expect(state.draft, '交叉的那一步不应加点').toBe(4)
    await page.getByRole('button', { name: '关闭提示' }).click()

    await page.getByRole('button', { name: '完成', exact: true }).click()
    await expect(page.getByTestId('polygon-count')).toHaveText('1 个')
    await expect(page.getByRole('button', { name: '删除选中' })).toBeEnabled()

    // 点空白取消选择
    await page.mouse.click(box.x + 6, box.y + 6)
    await expect(page.getByRole('button', { name: '删除选中' })).toBeDisabled()

    // 拖动顶点导致交叉：被阻止，顶点回退
    await page.getByTestId('region-chip-1').click()
    await expect(page.getByRole('button', { name: '删除选中' })).toBeEnabled()
    const vertex = await imagePointOf(page, 0.3, 0.3)
    const crossed = await imagePointOf(page, 0.5, 0.36)
    await page.mouse.move(vertex.x, vertex.y)
    await page.mouse.down()
    await page.mouse.move(crossed.x, crossed.y, { steps: 14 })
    await page.mouse.up()
    await expect(
      page.getByRole('alert').getByText('盲道区域的边线不能交叉'),
    ).toBeVisible()
    await expect(page.getByTestId('polygon-count')).toHaveText('1 个')
    await page.getByRole('button', { name: '关闭提示' }).click()

    // Esc 取消当前这一笔
    await page.getByRole('button', { name: '画盲道' }).click()
    await clickImagePoint(page, 0.3, 0.1)
    await clickImagePoint(page, 0.4, 0.1)
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('draw-hint')).toHaveCount(0)
    await expect(page.getByTestId('polygon-count')).toHaveText('1 个')
    await expect(page.getByText('已取消这一笔')).toBeVisible()
    state = await draftState(page)
    expect(state.draft).toBe(0)
    expect(state.drawing).toBe(false)

    // 撤销：删除最后一个区域
    await page.getByRole('button', { name: '画盲道' }).click()
    await clickImagePoint(page, 0.3, 0.12)
    await clickImagePoint(page, 0.42, 0.12)
    await clickImagePoint(page, 0.44, 0.24)
    await page.getByRole('button', { name: '完成', exact: true }).click()
    await expect(page.getByTestId('polygon-count')).toHaveText('2 个')
    await page.getByRole('button', { name: '撤销' }).click()
    await expect(page.getByTestId('polygon-count')).toHaveText('1 个')

    // 清除（需确认）
    await page.getByRole('button', { name: '清除' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.getByRole('button', { name: '确认清除' }).click()
    await expect(page.getByTestId('polygon-count')).toHaveText('0 个')

    await page.setViewportSize({ width: 1024, height: 720 })
    await page.setViewportSize({ width: 1366, height: 768 })
    await expect(stage).toHaveAttribute('data-image-ready', 'true')
    await expect(page.getByRole('heading', { name: '盲道检测' })).toBeVisible()
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true)
  })

  test('键盘可以选中并删除指定盲道区域', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.goto('/detect', { waitUntil: 'networkidle' })
    await uploadSample(page)
    const box = await page.getByTestId('detect-stage').boundingBox()
    if (!box) {
      throw new Error('找不到画布')
    }

    // 画两个区域（按原图坐标比例，列表出现后画布变矮也不会错位）
    for (const layout of [
      [
        [0.3, 0.3],
        [0.45, 0.3],
        [0.45, 0.5],
        [0.3, 0.5],
      ],
      [
        [0.55, 0.3],
        [0.7, 0.3],
        [0.7, 0.5],
        [0.55, 0.5],
      ],
    ]) {
      await page.getByRole('button', { name: '画盲道' }).click()
      for (const [fx, fy] of layout) {
        await clickImagePoint(page, fx, fy)
      }
      await clickImagePoint(page, layout[0][0], layout[0][1])
    }
    await expect(page.getByTestId('polygon-count')).toHaveText('2 个')

    // 点空白取消选择，删除按钮应变灰
    await page.mouse.click(box.x + 6, box.y + 6)
    await expect(page.getByRole('button', { name: '删除选中' })).toBeDisabled()

    // 只用键盘 Tab 走到区域按钮
    const chip1 = page.getByTestId('region-chip-1')
    const chip2 = page.getByTestId('region-chip-2')
    let reached = false
    for (let index = 0; index < 80; index += 1) {
      await page.keyboard.press('Tab')
      const focused = await page.evaluate(
        () => document.activeElement?.getAttribute('data-testid') ?? '',
      )
      if (focused === 'region-chip-1') {
        reached = true
        break
      }
    }
    expect(reached, 'Tab 应能进入第一个区域按钮').toBe(true)

    // 可见焦点：有 outline 或非零阴影
    const focusStyle = await chip1.evaluate((element) => {
      const style = window.getComputedStyle(element)
      return {
        outlineWidth: Number.parseFloat(style.outlineWidth) || 0,
        boxShadow: style.boxShadow,
      }
    })
    expect(
      focusStyle.outlineWidth > 0 || focusStyle.boxShadow !== 'none',
      '区域按钮获得焦点时应有可见焦点',
    ).toBe(true)

    await expect(chip1).toHaveAttribute('aria-pressed', 'false')
    await page.keyboard.press('Enter')
    await expect(chip1).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('button', { name: '删除选中' })).toBeEnabled()

    await page.keyboard.press('Tab')
    await expect(chip2).toBeFocused()
    await page.keyboard.press('Space')
    await expect(chip2).toHaveAttribute('aria-pressed', 'true')
    await expect(chip1).toHaveAttribute('aria-pressed', 'false')

    await page.keyboard.press('Tab')
    await page.keyboard.press('Shift+Tab')
    const deleteButton = page.getByRole('button', { name: '删除选中' })
    await expect(deleteButton).toBeEnabled()
    await deleteButton.click()
    await expect(page.getByTestId('polygon-count')).toHaveText('1 个')
    await expect(page.getByTestId('region-chip-2')).toHaveCount(0)
    await expect(page.getByTestId('region-chip-1')).toHaveAttribute(
      'aria-label',
      '选择盲道区域 1，4 个顶点',
    )
  })

  test('1366×768 下多行区域列表可点击、可聚焦且不被页脚遮挡', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.goto('/detect', { waitUntil: 'networkidle' })
    await uploadSample(page)

    const stage = page.getByTestId('detect-stage')
    const stageBox = await stage.boundingBox()
    if (!stageBox) {
      throw new Error('找不到画布')
    }
    const imageRect = async () => {
      const raw = await stage.getAttribute('data-image-rect')
      const [offsetX, offsetY, width, height] = (raw ?? '0,0,0,0').split(',').map(Number)
      return { offsetX, offsetY, width, height }
    }
    const imagePoint = async (fx: number, fy: number) => {
      const rect = await imageRect()
      return {
        x: stageBox.x + rect.offsetX + rect.width * fx,
        y: stageBox.y + rect.offsetY + rect.height * fy,
      }
    }

    // 在图片内的 4×4 网格画区域：先画 2 个，再补到 6 个（换行），最后补到 16 个（列表内部滚动）
    const grid = [
      [0.16, 0.18],
      [0.38, 0.18],
      [0.62, 0.18],
      [0.86, 0.18],
      [0.16, 0.42],
      [0.38, 0.42],
      [0.62, 0.42],
      [0.86, 0.42],
      [0.16, 0.66],
      [0.38, 0.66],
      [0.62, 0.66],
      [0.86, 0.66],
      [0.16, 0.88],
      [0.38, 0.88],
      [0.62, 0.88],
      [0.86, 0.88],
    ]
    const drawRegion = async (fx: number, fy: number) => {
      const halfX = 0.06
      const halfY = 0.06
      const corners = [
        [fx - halfX, fy - halfY],
        [fx + halfX, fy - halfY],
        [fx + halfX, fy + halfY],
        [fx - halfX, fy + halfY],
      ]
      await page.getByRole('button', { name: '画盲道' }).click()
      const start = await imagePoint(corners[0][0], corners[0][1])
      for (const [cx, cy] of corners) {
        const vertex = await imagePoint(cx, cy)
        await page.mouse.click(vertex.x, vertex.y)
        await page.waitForTimeout(120)
      }
      await page.mouse.click(start.x, start.y)
      await page.waitForTimeout(150)
    }

    const footerTop = async () =>
      page.evaluate(() => document.querySelector('footer')?.getBoundingClientRect().top ?? 0)

    const assertChipUsable = async (index: number) => {
      const chip = page.getByTestId(`region-chip-${index}`)
      await expect(chip).toBeVisible()
      const box = await chip.boundingBox()
      if (!box) {
        throw new Error(`区域 ${index} 没有盒子`)
      }
      const limit = await footerTop()
      expect(box.y, `区域 ${index} 顶部应在视口内`).toBeGreaterThanOrEqual(0)
      expect(box.y + box.height, `区域 ${index} 底部不应被页脚盖住`).toBeLessThanOrEqual(limit)
      // 按钮中心确实能命中自己，说明没有被页脚或其他元素挡住
      const hit = await page.evaluate(
        ([x, y]) => {
          const element = document.elementFromPoint(x, y)
          return element?.closest('[data-testid^="region-chip-"]')?.getAttribute('data-testid') ?? ''
        },
        [box.x + box.width / 2, box.y + box.height / 2],
      )
      expect(hit, `区域 ${index} 中心应能点到按钮本身`).toBe(`region-chip-${index}`)
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
      await expect(chip).toHaveAttribute('aria-pressed', 'true')
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
      await expect(chip).toHaveAttribute('aria-pressed', 'false')
    }

    // 2 个区域：列表只有一行，两个按钮都能点到
    await drawRegion(grid[0][0], grid[0][1])
    await drawRegion(grid[1][0], grid[1][1])
    await expect(page.getByTestId('polygon-count')).toHaveText('2 个')
    await assertChipUsable(1)
    await assertChipUsable(2)

    // 6 个区域：必须换到第二行，且第二个行仍完整露在页脚之上
    for (const [fx, fy] of grid.slice(2, 6)) {
      await drawRegion(fx, fy)
    }
    await expect(page.getByTestId('polygon-count')).toHaveText('6 个')

    const listMetrics = await page.evaluate(() => {
      const list = document.querySelector('[data-testid="region-list"]')
      const section = document.querySelector('section[aria-label="图片画布"]')
      if (!list || !section) {
        return null
      }
      return {
        listBottom: list.getBoundingClientRect().bottom,
        sectionBottom: section.getBoundingClientRect().bottom,
        scrollHeight: list.scrollHeight,
        clientHeight: list.clientHeight,
        pageOverflow: document.documentElement.scrollHeight - window.innerHeight,
      }
    })
    expect(listMetrics).not.toBeNull()
    expect(listMetrics!.listBottom).toBeLessThanOrEqual(listMetrics!.sectionBottom + 1)
    expect(listMetrics!.pageOverflow).toBeLessThanOrEqual(1)

    for (let index = 1; index <= 6; index += 1) {
      await assertChipUsable(index)
    }

    // 键盘：只按 Tab 到达第 6 个按钮，聚焦后完整可见，Enter 选中后可以删除
    await page.mouse.click(stageBox.x + 4, stageBox.y + 4)
    await expect(page.getByRole('button', { name: '删除选中' })).toBeDisabled()
    let reached = false
    for (let step = 0; step < 120; step += 1) {
      await page.keyboard.press('Tab')
      const focused = await page.evaluate(
        () => document.activeElement?.getAttribute('data-testid') ?? '',
      )
      if (focused === 'region-chip-6') {
        reached = true
        break
      }
    }
    expect(reached, 'Tab 应能到达第 6 个区域按钮').toBe(true)
    const focusedBox = await page.getByTestId('region-chip-6').boundingBox()
    const limitAfterFocus = await footerTop()
    expect(focusedBox).not.toBeNull()
    expect(focusedBox!.y + focusedBox!.height).toBeLessThanOrEqual(limitAfterFocus)
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('region-chip-6')).toHaveAttribute('aria-pressed', 'true')
    await page.getByRole('button', { name: '删除选中' }).click()
    await expect(page.getByTestId('polygon-count')).toHaveText('5 个')
    await expect(page.getByTestId('region-chip-6')).toHaveCount(0)

    // 更多区域：补到 16 个，列表高度封顶后内部滚动，Tab 到每个按钮都能完整露出
    // （第 6 个已在上面删除，这里再补 11 个，总数 16）
    for (const [fx, fy] of grid.slice(5, 16)) {
      await drawRegion(fx, fy)
    }
    await expect(page.getByTestId('polygon-count')).toHaveText('16 个')
    const scrollMetrics = await page.evaluate(() => {
      const list = document.querySelector('[data-testid="region-list"]')
      return list
        ? { scrollHeight: list.scrollHeight, clientHeight: list.clientHeight }
        : null
    })
    expect(scrollMetrics).not.toBeNull()
    expect(
      scrollMetrics!.scrollHeight > scrollMetrics!.clientHeight,
      '16 个区域时列表应在自身范围滚动',
    ).toBe(true)

    // 从列表第一个按钮开始，逐个 Tab，检查每个按钮聚焦后完整可见并可 Enter 选中
    await page.getByTestId('region-chip-1').focus()
    for (let index = 1; index <= 16; index += 1) {
      if (index > 1) {
        await page.keyboard.press('Tab')
      }
      await expect(page.getByTestId(`region-chip-${index}`)).toBeFocused()
      const box = await page.getByTestId(`region-chip-${index}`).boundingBox()
      const listBox = await page.getByTestId('region-list').boundingBox()
      expect(box && listBox).toBeTruthy()
      expect(box!.y, `区域 ${index} 聚焦后顶部在列表内`).toBeGreaterThanOrEqual(listBox!.y - 1)
      expect(box!.y + box!.height, `区域 ${index} 聚焦后底部在列表内`).toBeLessThanOrEqual(
        listBox!.y + listBox!.height + 1,
      )
      const limit = await footerTop()
      expect(box!.y + box!.height).toBeLessThanOrEqual(limit)
      await page.keyboard.press('Enter')
      await expect(page.getByTestId(`region-chip-${index}`)).toHaveAttribute(
        'aria-pressed',
        'true',
      )
      await page.keyboard.press('Space')
      await expect(page.getByTestId(`region-chip-${index}`)).toHaveAttribute(
        'aria-pressed',
        'false',
      )
      await page.getByTestId(`region-chip-${index}`).evaluate((element) => {
        ;(element as HTMLElement).focus()
      })
    }

    // 缩放后原图坐标仍对齐：按图片坐标算出的区域中心，缩放前后点击都选中同一区域
    const clickRegionCenter = async (index: number) => {
      const bounds = (await page.getByTestId(`region-chip-${index}`).getAttribute('data-bounds'))!
        .split(',')
        .map(Number)
      const rect = await imageRect()
      const currentStage = await stage.boundingBox()
      if (!currentStage) {
        throw new Error('找不到画布')
      }
      const cx = (bounds[0] + bounds[2]) / 2 / 1920
      const cy = (bounds[1] + bounds[3]) / 2 / 1280
      await page.mouse.click(
        currentStage.x + rect.offsetX + rect.width * cx,
        currentStage.y + rect.offsetY + rect.height * cy,
      )
    }

    await page.mouse.click(stageBox.x + 4, stageBox.y + 4)
    await expect(page.getByTestId('region-chip-2')).toHaveAttribute('aria-pressed', 'false')
    await clickRegionCenter(2)
    await expect(page.getByTestId('region-chip-2')).toHaveAttribute('aria-pressed', 'true')

    await page.setViewportSize({ width: 1024, height: 720 })
    await page.waitForTimeout(200)
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.waitForTimeout(300)
    const stageAfter = await stage.boundingBox()
    if (!stageAfter) {
      throw new Error('缩放后找不到画布')
    }
    await page.mouse.click(stageAfter.x + 4, stageAfter.y + 4)
    await expect(page.getByTestId('region-chip-2')).toHaveAttribute('aria-pressed', 'false')
    await clickRegionCenter(2)
    await expect(page.getByTestId('region-chip-2')).toHaveAttribute('aria-pressed', 'true')
    expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(1)
  })

  test('切换教学页后仍显示同一张当前图片', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.goto('/detect', { waitUntil: 'networkidle' })
    await uploadSample(page)
    await page.getByRole('button', { name: '画盲道' }).click()
    for (const [fx, fy] of [
      [0.3, 0.3],
      [0.45, 0.3],
      [0.45, 0.5],
      [0.3, 0.5],
    ]) {
      await clickImagePoint(page, fx, fy)
    }
    await clickImagePoint(page, 0.3, 0.3)
    await expect(page.getByTestId('polygon-count')).toHaveText('1 个')

    await page.getByRole('link', { name: '原理教学' }).click()
    await expect(page).toHaveURL(/\/learn$/)
    const meta = page.getByTestId('learn-image-meta')
    await expect(meta).toBeVisible()
    await expect(meta).toContainText('04_Blindengeleidestrook.jpg')
    await expect(meta).toContainText('1920 × 1280')
    await expect(meta).toContainText('盲道 1 个')
    await expect(
      // R6A 起分步讲解、盲道判断演示等多个小节都会显示同一张当前图片，
      // 这里只检查第一步“分步讲解”里的那张，避免与其它小节重名。
      page.locator('#steps').getByRole('img', {
        name: /当前案例图片：04_Blindengeleidestrook\.jpg/,
      }).first(),
    ).toBeVisible()

    // 回到检测页仍是同一案例
    await page.getByRole('link', { name: '盲道检测' }).click()
    await expect(page.getByTestId('polygon-count')).toHaveText('1 个')
    await expect(page.getByTestId('detect-stage')).toHaveAttribute(
      'data-image-ready',
      'true',
    )
  })

  test('首页、说明页、导航和后端状态点正常', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' })
    await expect(page.getByRole('heading', { level: 1 })).toContainText('看见盲道上的问题')
    await expect(page.getByRole('link', { name: '盲道检测' })).toBeVisible()
    await expect(page.getByRole('link', { name: '原理教学' })).toBeVisible()
    await expect(page.getByRole('link', { name: '网站说明' })).toBeVisible()
    await expect(page.getByText('检测服务在线')).toBeVisible({ timeout: 10_000 })

    await page.getByRole('link', { name: '网站说明' }).click()
    await expect(page).toHaveURL(/\/about$/)
    await expect(page.getByRole('heading', { name: '网站说明' })).toBeVisible()
    await expect(
      page.locator('footer').getByText('检测结果仅用于教学与辅助分析，不代表盲道安全可通行。'),
    ).toBeVisible()
  })

  test('辅助文字不小于 14px，间距是 4 的倍数', async ({ page }) => {
    for (const viewport of [
      { width: 1366, height: 768 },
      { width: 1920, height: 1080 },
    ]) {
      await page.setViewportSize(viewport)
      await page.goto('/detect', { waitUntil: 'networkidle' })

      const texts = [
        page.getByText('把 JPG 或 PNG 照片拖到这里，或选择一张内置示例。单张不超过 10MB。'),
        page.getByText('先上传一张盲道照片。'),
        page.getByText('滑块只是筛选本次识别的结果，不会重新运行模型；模型本次没有检出的物体，调低阈值也不会出现。'),
        page.getByText('图层', { exact: true }),
      ]
      for (const locator of texts) {
        const size = await locator.evaluate((element) =>
          Number.parseFloat(window.getComputedStyle(element).fontSize),
        )
        expect(size, `${await locator.innerText()} 字号`).toBeGreaterThanOrEqual(14)
        const clipped = await locator.evaluate(
          (element) => element.scrollWidth > element.clientWidth + 1,
        )
        expect(clipped, `${await locator.innerText()} 不应被截断`).toBe(false)
      }

      await uploadSample(page)
      await page.getByRole('button', { name: '画盲道' }).click()
      const hint = page.getByTestId('draw-hint')
      await expect(hint).toBeVisible()
      const hintStyle = await hint.evaluate((element) => {
        const style = window.getComputedStyle(element)
        return {
          fontSize: Number.parseFloat(style.fontSize),
          paddingTop: Number.parseFloat(style.paddingTop),
          gap: Number.parseFloat(style.columnGap),
        }
      })
      expect(hintStyle.fontSize).toBeGreaterThanOrEqual(14)
      expect(hintStyle.paddingTop % 4).toBe(0)
      expect(hintStyle.gap % 4).toBe(0)

      const layerRow = page
        .getByText('图层', { exact: true })
        .locator('xpath=..')
      const layerGap = await layerRow.evaluate((element) =>
        Number.parseFloat(window.getComputedStyle(element).columnGap),
      )
      expect(layerGap % 4).toBe(0)
      await page.keyboard.press('Escape')
    }
  })
})

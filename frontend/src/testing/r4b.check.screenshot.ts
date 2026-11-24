// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-23，R4B；修改：R4B-fix1 2026-11-23；修改：R4B-fix2 2026-11-24；修改：R4B-fix3 2026-11-24
// R4B 作者工具自查：真实后端检测、画盲道、采纳/拖动 AI 框、手画锥桶框、
// 填类别与占用、查看右侧比对、导出 JSON 和 index 条目；R4B-fix1 增加 EXIF、
// 自定义类别、状态图标和真正 content 校验的覆盖。
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

import { expect, test, type Page } from '@playwright/test'

import { sampleSchema, sampleIndexEntrySchema } from '../content/schema'
import {
  PROJECT_ROOT,
  addScreenshotLabel,
  stamp,
} from './r3bHelpers'
import {
  AUTHOR_EXIF_IMAGE,
  AUTHOR_IMAGE,
  centerAuthorStage,
  checkExportedContent,
  closeAuthorNotice,
  createGroundTruthByDrag,
  createMultiApp1Jpeg,
  dragGroundTruthHandle,
  drawAuthorPolygon,
  fillAuthorForm,
  runAuthorDetection,
  uploadAuthorImage,
} from './r4bHelpers'

const ROUND = process.env.PATHLAB_ROUND ?? 'R4B'
const EXIF_POLYGON = [
  { x: 0.12, y: 0.12 },
  { x: 0.88, y: 0.12 },
  { x: 0.88, y: 0.88 },
  { x: 0.12, y: 0.88 },
]

interface PageSignals {
  pageErrors: string[]
  consoleErrors: string[]
}

function watchSignals(page: Page): PageSignals {
  const signals: PageSignals = { pageErrors: [], consoleErrors: [] }
  page.on('pageerror', (error) => signals.pageErrors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') {
      signals.consoleErrors.push(message.text())
    }
  })
  return signals
}

test('R4B 作者工具完整制作并导出示例', async ({ page }) => {
  const signals = watchSignals(page)
  const outputDir = path.join(PROJECT_ROOT, 'data', 'r1_out')
  const screenshotDir = path.join(
    PROJECT_ROOT,
    'docs',
    'screenshots',
    ROUND,
  )
  await mkdir(outputDir, { recursive: true })
  await mkdir(screenshotDir, { recursive: true })

  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/author', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('author-page')).toBeVisible()
  await expect(page.getByRole('heading', { name: '示例制作工具' })).toBeVisible()
  await expect(page.getByRole('link', { name: '示例制作工具' })).toHaveCount(0)
  await expect(page.getByTestId('author-id')).toHaveValue('sample-03')
  await expect(page.getByTestId('author-knowledge-empty')).toHaveAttribute(
    'data-empty-kind',
    'detect',
  )

  await uploadAuthorImage(page)
  await closeAuthorNotice(page)
  await drawAuthorPolygon(page)
  await closeAuthorNotice(page)
  await runAuthorDetection(page)
  await expect(page.getByTestId('author-ai-list')).toBeVisible()
  await expect(page.getByTestId('author-ai-item-d1')).toContainText('自行车')
  await expect(page.getByTestId('author-preview')).toHaveAttribute(
    'data-ai-count',
    '1',
  )

  await page.getByTestId('author-ai-item-d1').getByRole('button').click()
  await expect(page.getByTestId('author-gt-item-g1')).toBeVisible()
  await expect(page.getByTestId('author-preview')).toHaveAttribute(
    'data-gt-count',
    '1',
  )
  await expect(
    page.getByTestId('author-ai-item-d1').getByTestId('status-badge'),
  ).toHaveCount(1)
  await expect(
    page.getByTestId('author-ai-item-d1').locator('svg').first(),
  ).toBeVisible()
  await expect(
    page.getByTestId('author-preview-ai-d1-judgement').locator('svg'),
  ).toHaveCount(1)
  await expect(
    page.getByTestId('author-preview-gt-g1-status').locator('svg'),
  ).toHaveCount(1)
  await closeAuthorNotice(page)

  // 标准答案选“不占用”，制造占用不一致并检查中文解释和图标。
  await page.getByTestId('author-gt-occupies-g1-no').click()
  await expect(page.getByTestId('author-preview')).toHaveAttribute(
    'data-occupancy-mismatch',
    '1',
  )
  await expect(
    page.getByTestId('author-preview-ai-d1-occupancy'),
  ).toContainText('AI 判为“占用”，标准答案是“不占用”')
  await expect(
    page.getByTestId('author-preview-ai-d1-occupancy').locator('svg'),
  ).toHaveCount(1)

  // 拖右边中点：标准框从 AI 框的右边界 886.81 缩到 700，IoU 落到 0.1~0.5。
  await centerAuthorStage(page)
  await dragGroundTruthHandle(
    page,
    { x: 886.81 / 1600, y: 990.81 / 1200 },
    { x: 700 / 1600, y: 990.81 / 1200 },
  )
  await expect(page.getByTestId('author-gt-item-g1')).toContainText(
    /框坐标：569, 865, (699|700), 1117/,
  )
  await expect(
    page.getByTestId('author-preview-ai-d1-judgement'),
  ).toHaveText('位置偏了')

  // 在照片空白处按住拖动，新画锥桶框。
  await centerAuthorStage(page)
  await createGroundTruthByDrag(
    page,
    { x: 650 / 1600, y: 700 / 1200 },
    { x: 780 / 1600, y: 850 / 1200 },
  )
  await expect(page.getByTestId('author-gt-item-g2')).toBeVisible()
  await page.getByTestId('author-gt-category-g2').selectOption('traffic_cone')
  await page.getByTestId('author-gt-occupies-g2-yes').click()
  await page
    .getByTestId('author-gt-note-g2')
    .fill('锥桶立在盲道中间；COCO 80 类里没有锥桶，模型无法检出。')
  await expect(
    page.getByTestId('author-gt-category-status-g2'),
  ).toHaveAttribute('data-category-kind', 'custom-unknown')
  await expect(
    page.getByTestId('author-gt-category-status-g2').locator('svg'),
  ).toHaveCount(1)

  await expect(page.getByTestId('author-preview')).toHaveAttribute(
    'data-missed',
    '1',
  )
  await expect(page.getByTestId('author-preview')).toHaveAttribute(
    'data-offset',
    '1',
  )
  await expect(page.getByTestId('author-knowledge-points')).toContainText(
    'COCO',
  )
  await expect(page.getByTestId('author-preview-gt-g2')).toContainText('漏检')
  await expect(
    page.getByTestId('author-preview-gt-g2-status').locator('svg'),
  ).toHaveCount(1)

  await fillAuthorForm(page)
  await page.getByRole('switch', { name: '放到首页精选' }).click()
  await page.getByRole('switch', { name: '标记为占位示例' }).click()
  await expect(page.getByTestId('author-id')).toHaveValue('sample-03')
  await expect(page.getByTestId('author-export-success')).toHaveCount(0)

  const downloadPromise = page.waitForEvent('download')
  await page.getByTestId('author-export').click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toBe('sample-03.json')
  const downloadedPath = await download.path()
  expect(downloadedPath).not.toBeNull()
  const jsonText = await readFile(downloadedPath as string, 'utf8')
  const parsed = sampleSchema.parse(JSON.parse(jsonText))
  expect(parsed.id).toBe('sample-03')
  expect(parsed.image).toBe('sample-03.jpg')
  expect(parsed.polygons).toHaveLength(1)
  expect(parsed.detections).toHaveLength(1)
  expect(parsed.detections[0].status).toBe('suspected')
  expect(parsed.groundTruth).toHaveLength(2)
  const cone = parsed.groundTruth.find(
    (item) => item.class_name === 'traffic_cone',
  )
  expect(cone?.occupies).toBe('yes')
  expect(parsed.placeholder).toBe(true)
  expect(parsed.featured).toBe(true)
  expect(parsed.errorCase).toBe('unknown_class')
  expect(parsed.errorExplanation).toContain('COCO 80 类')

  const indexText = await page.getByTestId('author-index-entry').inputValue()
  const indexEntry = sampleIndexEntrySchema.parse(JSON.parse(indexText))
  expect(indexEntry.id).toBe(parsed.id)
  expect(indexEntry.thumbnail).toBe(parsed.image)
  expect(indexEntry.tags).toContain('占位')

  await writeFile(
    path.join(outputDir, 'r4b_export_sample03.json'),
    jsonText,
    'utf8',
  )
  await writeFile(
    path.join(outputDir, 'r4b_index_entry_sample03.json'),
    indexText,
    'utf8',
  )
  const contentCheckOutput = await checkExportedContent({
    label: 'normal-photo',
    sampleJson: jsonText,
    indexEntryJson: indexText,
    imagePath: AUTHOR_IMAGE,
  })
  expect(contentCheckOutput).toContain('内容校验通过：1 个示例')
  await writeFile(
    path.join(outputDir, 'r4b_fix1_check_normal.txt'),
    contentCheckOutput,
    'utf8',
  )
  console.log(contentCheckOutput.trim())

  await expect(page.getByTestId('author-export-success')).toContainText(
    'sample-03.json',
  )
  await closeAuthorNotice(page)
  await page.getByTestId('author-export-card').evaluate((element) => {
    element.scrollIntoView({ block: 'start', behavior: 'instant' })
    window.scrollBy({ top: -80, behavior: 'instant' })
  })
  await page.waitForTimeout(200)

  const time = stamp()
  await addScreenshotLabel(page, ROUND, time.label)
  await page.screenshot({
    path: path.join(
      screenshotDir,
      `author_exported_1366x768_${time.file}.png`,
    ),
    fullPage: false,
  })

  expect(signals.pageErrors).toEqual([])
  expect(signals.consoleErrors).toEqual([])
  console.log(
    'R4B 作者工具：导出 sample-03.json，示例 schema 和 index 条目校验通过。',
  )
})

test('R4B-fix3 EXIF 方向、自定义类别和真实内容校验', async ({ page }) => {
  const signals = watchSignals(page)
  const outputDir = path.join(PROJECT_ROOT, 'data', 'r1_out')
  const screenshotDir = path.join(
    PROJECT_ROOT,
    'docs',
    'screenshots',
    ROUND,
  )
  await mkdir(outputDir, { recursive: true })
  await mkdir(screenshotDir, { recursive: true })

  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/author', { waitUntil: 'networkidle' })
  await uploadAuthorImage(page, AUTHOR_EXIF_IMAGE)
  await expect(page.getByTestId('author-photo-size')).toHaveText('600×800')
  await closeAuthorNotice(page)
  await drawAuthorPolygon(page, EXIF_POLYGON)
  await closeAuthorNotice(page)
  await runAuthorDetection(page)
  await expect(page.getByTestId('author-knowledge-empty')).toHaveAttribute(
    'data-empty-kind',
    'ground-truth',
  )
  await centerAuthorStage(page)
  await createGroundTruthByDrag(
    page,
    { x: 0.2, y: 0.15 },
    { x: 0.55, y: 0.4 },
  )
  await expect(page.getByTestId('author-gt-item-g1')).toBeVisible()

  await page.getByTestId('author-gt-category-g1').selectOption('other')
  await page.getByTestId('author-gt-other-g1').fill('猫')
  await page.getByTestId('author-gt-other-g1').press('Tab')
  await expect(
    page.getByTestId('author-gt-category-status-g1'),
  ).toHaveAttribute('data-category-kind', 'coco-undisplayed')
  await expect(
    page.getByTestId('author-preview-gt-g1-category'),
  ).toContainText('网站只展示其中的 12 类')
  await expect(
    page.getByTestId('author-preview-gt-g1'),
  ).not.toContainText('模型没有这个概念')
  await closeAuthorNotice(page)
  await centerAuthorStage(page)
  const catTime = stamp()
  await addScreenshotLabel(page, ROUND, catTime.label)
  await page.screenshot({
    path: path.join(
      screenshotDir,
      `author_exif_cat_1366x768_${catTime.file}.png`,
    ),
    fullPage: false,
  })

  await page.getByTestId('author-gt-other-g1').fill('手提包')
  await page.getByTestId('author-gt-other-g1').press('Tab')
  await expect(
    page.getByTestId('author-gt-category-status-g1'),
  ).toHaveAttribute('data-category-kind', 'coco-undisplayed')
  await expect(page.getByTestId('author-preview-gt-g1')).toContainText('手提包')

  await page.getByTestId('author-gt-other-g1').fill('奇怪物体')
  await page.getByTestId('author-gt-other-g1').press('Tab')
  await expect(
    page.getByTestId('author-gt-category-status-g1'),
  ).toHaveAttribute('data-category-kind', 'unconfirmed')
  await expect(
    page.getByTestId('author-preview-gt-g1-category'),
  ).toContainText('还没有匹配到已知的 COCO 类别')
  await expect(
    page.getByTestId('author-preview-gt-g1'),
  ).not.toContainText('模型没有这个概念')

  await page.getByTestId('author-gt-other-g1').fill('锥桶')
  await page.getByTestId('author-gt-other-g1').press('Tab')
  await expect(
    page.getByTestId('author-gt-category-status-g1'),
  ).toHaveAttribute('data-category-kind', 'custom-unknown')
  await expect(page.getByTestId('author-preview-gt-g1')).toContainText(
    '模型没有这个概念',
  )

  await page.getByTestId('author-gt-category-g1').selectOption('other')
  await page.getByTestId('author-gt-other-g1').fill('猫咪')
  await page.getByTestId('author-gt-other-g1').press('Tab')
  await expect(
    page.getByTestId('author-gt-category-status-g1'),
  ).toHaveAttribute('data-category-kind', 'unconfirmed')
  await page.getByTestId('author-gt-occupies-g1-yes').click()
  await page
    .getByTestId('author-gt-note-g1')
    .fill('猫咪在工具中暂未识别；应先按 cat 处理，不能确认模型不认识。')
  await page.getByTestId('author-id').fill('sample-94')
  await fillAuthorForm(page, {
    title: 'EXIF 方向的待确认类别',
    description: 'Orientation=6 的照片按校正后的 600×800 导出。',
    errorCase: null,
  })
  await page.getByRole('switch', { name: '放到首页精选' }).click()
  await page.getByRole('switch', { name: '标记为占位示例' }).click()
  await closeAuthorNotice(page)

  // 负例：未确认类别不能发布。
  await page.getByTestId('author-export').click()
  await expect(page.getByTestId('author-export-errors')).toContainText(
    '类别还未确认',
  )
  await expect(page.getByTestId('author-export-success')).toHaveCount(0)

  // 正例：改用确实不在 COCO 80 类里的“水泥隔离墩”，人工核对后确认。
  await page.getByTestId('author-gt-other-g1').fill('水泥隔离墩')
  await page.getByTestId('author-gt-other-g1').press('Tab')
  await expect(
    page.getByTestId('author-gt-category-status-g1'),
  ).toHaveAttribute('data-category-kind', 'unconfirmed')
  await page.getByTestId('author-gt-confirm-unknown-g1').check()
  await page
    .getByTestId('author-gt-note-g1')
    .fill('已人工核对：水泥隔离墩不在 COCO 80 类中，发布时按模型不认识处理。')
  await fillAuthorForm(page, {
    title: 'EXIF 方向的水泥隔离墩',
    description: '水泥隔离墩不在 COCO 80 类；照片按校正后的 600×800 导出。',
    errorCase: null,
  })
  await expect(
    page.getByTestId('author-gt-category-status-g1'),
  ).toHaveAttribute('data-category-kind', 'custom-unknown')
  await expect(page.getByTestId('author-preview-gt-g1')).toContainText(
    '模型没有这个概念',
  )

  await closeAuthorNotice(page)
  await page.getByTestId('author-gt-item-g1').evaluate((element) => {
    element.scrollIntoView({ block: 'start', behavior: 'instant' })
    window.scrollBy({ top: -80, behavior: 'instant' })
  })
  await page.waitForTimeout(200)
  const confirmationTime = stamp()
  await addScreenshotLabel(page, ROUND, confirmationTime.label)
  await page.screenshot({
    path: path.join(
      screenshotDir,
      `author_cement_barrier_confirmation_1366x768_${confirmationTime.file}.png`,
    ),
    fullPage: false,
  })

  const downloadPromise = page.waitForEvent('download')
  await page.getByTestId('author-export').click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toBe('sample-94.json')
  const downloadedPath = await download.path()
  expect(downloadedPath).not.toBeNull()
  const jsonText = await readFile(downloadedPath as string, 'utf8')
  const parsed = sampleSchema.parse(JSON.parse(jsonText))
  expect(parsed.width).toBe(600)
  expect(parsed.height).toBe(800)
  expect(parsed.image).toBe('sample-94.jpg')
  expect(parsed.groundTruth[0].class_name).toBe('custom_unknown')
  expect(parsed.groundTruth[0].label_zh).toBe('水泥隔离墩')
  expect(parsed.groundTruth[0].box[0]).toBeGreaterThanOrEqual(0)
  expect(parsed.groundTruth[0].box[2]).toBeLessThanOrEqual(600)
  expect(parsed.groundTruth[0].box[3]).toBeLessThanOrEqual(800)

  const indexText = await page.getByTestId('author-index-entry').inputValue()
  const indexEntry = sampleIndexEntrySchema.parse(JSON.parse(indexText))
  expect(indexEntry.featured).toBe(true)

  const contentCheckOutput = await checkExportedContent({
    label: 'exif-photo',
    sampleJson: jsonText,
    indexEntryJson: indexText,
    imagePath: AUTHOR_EXIF_IMAGE,
  })
  expect(contentCheckOutput).toContain('内容校验通过：1 个示例')
  console.log(contentCheckOutput.trim())

  await writeFile(
    path.join(outputDir, 'r4b_fix3_export_exif_sample94.json'),
    jsonText,
    'utf8',
  )
  await writeFile(
    path.join(outputDir, 'r4b_fix3_index_entry_exif.json'),
    indexText,
    'utf8',
  )
  await writeFile(
    path.join(outputDir, 'r4b_fix3_check_exif.txt'),
    contentCheckOutput,
    'utf8',
  )

  await closeAuthorNotice(page)
  await centerAuthorStage(page)
  const time = stamp()
  await addScreenshotLabel(page, ROUND, time.label)
  await page.screenshot({
    path: path.join(
      screenshotDir,
      `author_exif_cement_barrier_1366x768_${time.file}.png`,
    ),
    fullPage: false,
  })

  expect(signals.pageErrors).toEqual([])
  expect(signals.consoleErrors).toEqual([])
  console.log(
    'R4B-fix3 EXIF 照片：猫咪未确认负例先拦截；水泥隔离墩核对确认后导出 600×800，真实 check:content 通过。',
  )
})

test('R4B-fix2 多 APP1 方向、逐键空格和真实内容校验', async ({ page }) => {
  const signals = watchSignals(page)
  const outputDir = path.join(PROJECT_ROOT, 'data', 'r1_out')
  await mkdir(outputDir, { recursive: true })
  const multiApp1Path = await createMultiApp1Jpeg(
    path.join(outputDir, 'r4b_fix2_multi_app1.jpg'),
  )

  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/author', { waitUntil: 'networkidle' })
  await uploadAuthorImage(page, multiApp1Path)
  await expect(page.getByTestId('author-photo-size')).toHaveText('600×800')
  await closeAuthorNotice(page)
  await drawAuthorPolygon(page, EXIF_POLYGON)
  await closeAuthorNotice(page)
  await runAuthorDetection(page)
  await centerAuthorStage(page)
  await createGroundTruthByDrag(
    page,
    { x: 0.2, y: 0.15 },
    { x: 0.55, y: 0.4 },
  )
  await page.getByTestId('author-gt-category-g1').selectOption('other')
  const otherInput = page.getByTestId('author-gt-other-g1')
  await otherInput.fill('')
  await otherInput.click()
  await otherInput.pressSequentially('traffic light', { delay: 25 })
  // 输入期间必须原样保留空格，不能每按一次键就 trim 回写。
  await expect(otherInput).toHaveValue('traffic light')
  await otherInput.press('Tab')
  await expect(otherInput).toHaveValue('红绿灯')
  await expect(
    page.getByTestId('author-gt-category-status-g1'),
  ).toHaveAttribute('data-category-kind', 'coco-undisplayed')
  await expect(page.getByTestId('author-preview-gt-g1')).toContainText(
    '网站只展示其中的 12 类',
  )

  await page.getByTestId('author-gt-occupies-g1-yes').click()
  await page
    .getByTestId('author-gt-note-g1')
    .fill('traffic light 是 COCO 80 类之一，但网站只展示 12 类。')
  await page.getByTestId('author-id').fill('sample-93')
  await fillAuthorForm(page, {
    title: '多 APP1 的交通灯',
    description: 'EXIF 后插入 XMP，仍按 600×800 导出。',
    errorCase: null,
  })
  await page.getByRole('switch', { name: '放到首页精选' }).click()
  await page.getByRole('switch', { name: '标记为占位示例' }).click()
  await closeAuthorNotice(page)

  const downloadPromise = page.waitForEvent('download')
  await page.getByTestId('author-export').click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toBe('sample-93.json')
  const downloadedPath = await download.path()
  expect(downloadedPath).not.toBeNull()
  const jsonText = await readFile(downloadedPath as string, 'utf8')
  const parsed = sampleSchema.parse(JSON.parse(jsonText))
  expect(parsed.width).toBe(600)
  expect(parsed.height).toBe(800)
  expect(parsed.groundTruth[0].class_name).toBe('traffic light')
  expect(parsed.groundTruth[0].label_zh).toBe('红绿灯')

  const indexText = await page.getByTestId('author-index-entry').inputValue()
  const contentCheckOutput = await checkExportedContent({
    label: 'multi-app1-photo',
    sampleJson: jsonText,
    indexEntryJson: indexText,
    imagePath: multiApp1Path,
  })
  expect(contentCheckOutput).toContain('内容校验通过：1 个示例')
  console.log(contentCheckOutput.trim())

  await writeFile(
    path.join(outputDir, 'r4b_fix2_export_multi_app1_sample93.json'),
    jsonText,
    'utf8',
  )
  await writeFile(
    path.join(outputDir, 'r4b_fix2_index_entry_multi_app1.json'),
    indexText,
    'utf8',
  )
  await writeFile(
    path.join(outputDir, 'r4b_fix2_check_multi_app1.txt'),
    contentCheckOutput,
    'utf8',
  )

  expect(signals.pageErrors).toEqual([])
  expect(signals.consoleErrors).toEqual([])
  console.log(
    'R4B-fix2 多 APP1：校正尺寸 600×800，逐键 traffic light 保留空格，真实 check:content 通过。',
  )
})

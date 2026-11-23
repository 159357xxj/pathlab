// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-23，R4B
// R4B 作者工具自查：真实后端检测、画盲道、采纳/拖动 AI 框、手画锥桶框、
// 填类别与占用、查看右侧比对、导出 JSON 和 index 条目。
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
  centerAuthorStage,
  closeAuthorNotice,
  createGroundTruthByDrag,
  dragGroundTruthHandle,
  drawAuthorPolygon,
  fillAuthorForm,
  runAuthorDetection,
  uploadAuthorImage,
} from './r4bHelpers'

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
    'R4B',
  )
  await mkdir(outputDir, { recursive: true })
  await mkdir(screenshotDir, { recursive: true })

  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/author', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('author-page')).toBeVisible()
  await expect(page.getByRole('heading', { name: '示例制作工具' })).toBeVisible()
  await expect(page.getByRole('link', { name: '示例制作工具' })).toHaveCount(0)
  await expect(page.getByTestId('author-id')).toHaveValue('sample-03')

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
  await closeAuthorNotice(page)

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
  await addScreenshotLabel(page, 'R4B', time.label)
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
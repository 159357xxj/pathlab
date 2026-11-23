// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-23，R4B；修改：R4B-fix1 2026-11-23；修改：R4B-fix2 2026-11-24
import { execFileSync } from 'node:child_process'
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'

import { expect, type Page } from '@playwright/test'

import { FRONTEND_ROOT, PROJECT_ROOT } from './r3bHelpers'

export const AUTHOR_IMAGE = path.join(
  FRONTEND_ROOT,
  'public',
  'samples',
  'sample-01.jpg',
)
export const AUTHOR_EXIF_IMAGE = path.join(
  FRONTEND_ROOT,
  'src',
  'lib',
  '__fixtures__',
  'exif-orientation-6.jpg',
)

function firstApp1Range(bytes: Buffer): { start: number; end: number } {
  let offset = 2
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1
      continue
    }
    let markerOffset = offset + 1
    while (markerOffset < bytes.length && bytes[markerOffset] === 0xff) {
      markerOffset += 1
    }
    if (markerOffset + 3 > bytes.length) {
      break
    }
    const marker = bytes[markerOffset]
    if (
      marker === 0xd8 ||
      marker === 0x01 ||
      (marker >= 0xd0 && marker <= 0xd7)
    ) {
      offset = markerOffset + 1
      continue
    }
    if (marker === 0xd9 || marker === 0xda) {
      break
    }
    const length = bytes.readUInt16BE(markerOffset + 1)
    const end = markerOffset + 1 + length
    if (marker === 0xe1) {
      return { start: offset, end }
    }
    offset = end
  }
  throw new Error('EXIF fixture 里没有 APP1')
}

/** 在 EXIF APP1 后插入一段 XMP APP1，不改变 JPEG 像素。 */
export async function createMultiApp1Jpeg(outputPath: string): Promise<string> {
  const bytes = await readFile(AUTHOR_EXIF_IMAGE)
  const range = firstApp1Range(bytes)
  const xml =
    'http://ns.adobe.com/xap/1.0/\u0000' +
    '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"/></x:xmpmeta>'
  const payload = Buffer.from(xml, 'utf8')
  const segment = Buffer.alloc(4 + payload.length)
  segment[0] = 0xff
  segment[1] = 0xe1
  segment.writeUInt16BE(payload.length + 2, 2)
  payload.copy(segment, 4)
  await writeFile(
    outputPath,
    Buffer.concat([
      bytes.subarray(0, range.end),
      segment,
      bytes.subarray(range.end),
    ]),
  )
  return outputPath
}

export const AUTHOR_POLYGON = [
  { x: 500 / 1600, y: 1190 / 1200 },
  { x: 930 / 1600, y: 1190 / 1200 },
  { x: 820 / 1600, y: 690 / 1200 },
  { x: 620 / 1600, y: 690 / 1200 },
]

export async function authorImagePoint(
  page: Page,
  x: number,
  y: number,
): Promise<{ x: number; y: number }> {
  const stage = page.getByTestId('author-stage')
  const stageBox = await stage.boundingBox()
  const raw = await stage.getAttribute('data-image-rect')
  if (!stageBox || !raw) {
    throw new Error('找不到作者画布或图片显示矩形')
  }
  const [offsetX, offsetY, width, height] = raw.split(',').map(Number)
  return {
    x: stageBox.x + offsetX + width * x,
    y: stageBox.y + offsetY + height * y,
  }
}

export async function centerAuthorStage(page: Page) {
  await page
    .getByTestId('author-stage')
    .evaluate((element) =>
      element.scrollIntoView({ block: 'center', behavior: 'instant' }),
    )
  await page.waitForTimeout(200)
}

export async function uploadAuthorImage(
  page: Page,
  filePath: string = AUTHOR_IMAGE,
) {
  await page.getByTestId('author-image-input').setInputFiles(filePath)
  await expect(page.getByTestId('author-stage')).toHaveAttribute(
    'data-image-ready',
    'true',
  )
  await expect(page.getByTestId('author-photo-name')).toContainText(
    path.basename(filePath),
  )
}

export async function drawAuthorPolygon(
  page: Page,
  points: ReadonlyArray<{ x: number; y: number }> = AUTHOR_POLYGON,
) {
  await page.getByTestId('author-draw').click()
  await expect(page.getByTestId('author-draw-hint')).toBeVisible()
  await page
    .getByTestId('author-stage')
    .evaluate((element) =>
      element.scrollIntoView({ block: 'center', behavior: 'instant' }),
    )
  await page.waitForTimeout(200)
  for (const point of points) {
    const screen = await authorImagePoint(page, point.x, point.y)
    await page.mouse.click(screen.x, screen.y)
    await page.waitForTimeout(90)
  }
  const first = await authorImagePoint(page, points[0].x, points[0].y)
  await page.mouse.click(first.x, first.y)
  await expect(page.getByTestId('author-polygon-count')).toHaveText(
    '盲道 1 个',
  )
}

export async function runAuthorDetection(page: Page) {
  await page.getByTestId('author-detect').click()
  // 暖机后的推理可能很快结束，不能把“加载遮罩一定出现”当成固定前提。
  await expect(page.getByTestId('author-detect')).toContainText(
    '重新运行检测',
    { timeout: 30_000 },
  )
  await expect(page.getByTestId('author-detecting-overlay')).toHaveCount(0, {
    timeout: 30_000,
  })
}

export async function dragGroundTruthHandle(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
) {
  const start = await authorImagePoint(page, from.x, from.y)
  const end = await authorImagePoint(page, to.x, to.y)
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(end.x, end.y, { steps: 16 })
  await page.mouse.up()
}

export async function createGroundTruthByDrag(
  page: Page,
  start: { x: number; y: number },
  end: { x: number; y: number },
) {
  const from = await authorImagePoint(page, start.x, start.y)
  const to = await authorImagePoint(page, end.x, end.y)
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 16 })
  await page.mouse.up()
}

export async function fillAuthorForm(
  page: Page,
  options: {
    title?: string
    description?: string
    errorCase?: string | null
    explanation?: string
  } = {},
) {
  const {
    title = '锥桶挡在盲道中间',
    description = '自行车被正确检出；锥桶不在 COCO 80 类里，需要人工补框。',
    errorCase = 'unknown_class',
    explanation = '锥桶不在 COCO 80 类里，模型没有这个概念，所以只能靠人工补框。',
  } = options
  await page.getByTestId('author-title').fill(title)
  await page.getByTestId('author-description').fill(description)
  await page.getByTestId('author-error-case').selectOption(errorCase ?? '')
  if (errorCase) {
    await page
      .getByTestId('author-error-explanation')
      .fill(explanation)
  }
}

export async function checkExportedContent(input: {
  label: string
  sampleJson: string
  indexEntryJson: string
  imagePath: string
}): Promise<string> {
  const sample = JSON.parse(input.sampleJson) as {
    id: string
    image: string
  }
  const entry = JSON.parse(input.indexEntryJson) as unknown
  const tempDir = path.join(
    PROJECT_ROOT,
    'data',
    'r1_out',
    `r4b-fix1-check-${input.label}`,
  )
  await rm(tempDir, { recursive: true, force: true })
  await mkdir(tempDir, { recursive: true })
  try {
    await writeFile(
      path.join(tempDir, `${sample.id}.json`),
      input.sampleJson,
      'utf8',
    )
    await writeFile(
      path.join(tempDir, 'index.json'),
      `${JSON.stringify([entry], null, 2)}\n`,
      'utf8',
    )
    await copyFile(input.imagePath, path.join(tempDir, sample.image))
    return execFileSync(
      process.execPath,
      ['--experimental-strip-types', 'scripts/check-content.ts', tempDir],
      {
        cwd: FRONTEND_ROOT,
        encoding: 'utf8',
      },
    )
  } finally {
    await rm(tempDir, { recursive: true, force: true })
  }
}

export async function closeAuthorNotice(page: Page) {
  const close = page.getByRole('button', { name: '关闭提示' })
  if ((await close.count()) > 0) {
    await close.first().click()
    await page.waitForTimeout(100)
  }
}

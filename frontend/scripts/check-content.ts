// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-22，R4A；修改：R4A-fix1 2026-11-22；修改：R4B-fix1 2026-11-23；修改：R5A 2026-11-24；修改：R5A-fix1 2026-11-24；修改：R5B 2026-11-25；修改：R5B-fix1 2026-11-25；修改：R6A 2026-11-26；修改：R7 2026-11-28；修改：R7-fix1 2026-11-28
/**
 * 校验 frontend/public/samples 下的全部预设示例、知识点卡片、反馈模板、教学文案、测验题库和 IoU 挑战。
 * 运行：npm run check:content
 * 也可传入一个临时示例目录：node scripts/check-content.ts <目录>
 * 不依赖浏览器或后端；图片只读文件头，不加载到内存解码。
 * 自查脚本可以用环境变量 PATHLAB_IOU_CHALLENGES_PATH 指向一份临时 iou_challenges.json。
 */
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  FEEDBACK_PLACEHOLDERS,
  feedbackTemplatesSchema,
} from '../src/content/feedbackTemplateSchema.ts'
import { lessonContentSchema } from '../src/content/lessonSchema.ts'
import {
  CORRECTION_CARD_IDS,
  knowledgeCardsSchema,
} from '../src/content/knowledgeCardSchema.ts'
import { quizSchema } from '../src/content/quizSchema.ts'
import {
  sampleIndexSchema,
  sampleSchema,
  type Sample,
} from '../src/content/schema.ts'
import { ISSUE_CARD_IDS } from '../src/content/sampleIssueCardIds.ts'
import { formatZodError } from '../src/content/validationMessages.ts'
import {
  imageSizeFromBuffer,
  type ImageSize,
} from '../src/lib/imageFileSize.ts'
import { checkIouChallenges } from '../src/lib/iouChallengeValidation.ts'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const FRONTEND_ROOT = path.resolve(HERE, '..')
const DEFAULT_SAMPLES_DIR = path.join(FRONTEND_ROOT, 'public', 'samples')
const CARDS_PATH = path.join(FRONTEND_ROOT, 'src', 'content', 'cards.json')
const FEEDBACK_PATH = path.join(
  FRONTEND_ROOT,
  'src',
  'content',
  'feedback_templates.json',
)
const LESSONS_PATH = path.join(FRONTEND_ROOT, 'src', 'content', 'lessons.json')
const QUIZ_PATH = path.join(FRONTEND_ROOT, 'src', 'content', 'quiz.json')
const IOU_CHALLENGES_PATH = process.env.PATHLAB_IOU_CHALLENGES_PATH
  ? path.resolve(process.env.PATHLAB_IOU_CHALLENGES_PATH)
  : path.join(FRONTEND_ROOT, 'src', 'content', 'iou_challenges.json')
const SAMPLES_DIR = process.argv[2]
  ? path.resolve(process.argv[2])
  : DEFAULT_SAMPLES_DIR

async function readJson(fileName: string): Promise<{ body?: unknown; errors: string[] }> {
  const filePath = path.join(SAMPLES_DIR, fileName)
  let text: string
  try {
    text = await readFile(filePath, 'utf8')
  } catch {
    return { errors: [`找不到文件 ${fileName}`] }
  }
  try {
    return { body: JSON.parse(text) as unknown, errors: [] }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return { errors: [`${fileName} 不是有效的 JSON：${message}`] }
  }
}

async function readCards(): Promise<{ body?: unknown; errors: string[] }> {
  let text: string
  try {
    text = await readFile(CARDS_PATH, 'utf8')
  } catch {
    return { errors: ['找不到 src/content/cards.json'] }
  }
  try {
    return { body: JSON.parse(text) as unknown, errors: [] }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return { errors: [`cards.json 不是有效的 JSON：${message}`] }
  }
}

async function readFeedbackTemplates(): Promise<{ body?: unknown; errors: string[] }> {
  let text: string
  try {
    text = await readFile(FEEDBACK_PATH, 'utf8')
  } catch {
    return { errors: ['找不到 src/content/feedback_templates.json'] }
  }
  try {
    return { body: JSON.parse(text) as unknown, errors: [] }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return { errors: [`feedback_templates.json 不是有效的 JSON：${message}`] }
  }
}

async function readLessons(): Promise<{ body?: unknown; errors: string[] }> {
  let text: string
  try {
    text = await readFile(LESSONS_PATH, 'utf8')
  } catch {
    return { errors: ['找不到 src/content/lessons.json'] }
  }
  try {
    return { body: JSON.parse(text) as unknown, errors: [] }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return { errors: [`lessons.json 不是有效的 JSON：${message}`] }
  }
}

async function readIouChallenges(): Promise<{ body?: unknown; errors: string[] }> {
  let text: string
  try {
    text = await readFile(IOU_CHALLENGES_PATH, 'utf8')
  } catch {
    return { errors: ['找不到 src/content/iou_challenges.json'] }
  }
  try {
    return { body: JSON.parse(text) as unknown, errors: [] }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return { errors: [`iou_challenges.json 不是有效的 JSON：${message}`] }
  }
}

async function readQuiz(): Promise<{ body?: unknown; errors: string[] }> {
  let text: string
  try {
    text = await readFile(QUIZ_PATH, 'utf8')
  } catch {
    return { errors: ['找不到 src/content/quiz.json'] }
  }
  try {
    return { body: JSON.parse(text) as unknown, errors: [] }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return { errors: [`quiz.json 不是有效的 JSON：${message}`] }
  }
}

function checkFeedbackPlaceholders(value: unknown): string[] {
  const allowed = new Set<string>(FEEDBACK_PLACEHOLDERS)
  const errors: string[] = []

  const walk = (current: unknown, field: string) => {
    if (typeof current === 'string') {
      for (const match of current.matchAll(/\{(\w+)\}/g)) {
        const name = match[1]
        if (!allowed.has(name)) {
          errors.push(
            `feedback_templates.json 的 ${field} 使用了不支持的占位符 {${name}}`,
          )
        }
      }
      return
    }
    if (Array.isArray(current)) {
      current.forEach((item, index) => walk(item, `${field}[${index}]`))
      return
    }
    if (current && typeof current === 'object') {
      for (const [key, item] of Object.entries(current)) {
        walk(item, field === '根节点' ? key : `${field}.${key}`)
      }
    }
  }

  walk(value, '根节点')
  return errors
}

async function imageSize(fileName: string): Promise<ImageSize | null> {
  const buffer = await readFile(path.join(SAMPLES_DIR, fileName))
  return imageSizeFromBuffer(buffer, fileName)
}

function checkGeometry(sample: Sample): string[] {
  const errors: string[] = []
  const within = (x: number, y: number) =>
    x >= 0 && y >= 0 && x <= sample.width && y <= sample.height

  const duplicateIds = (kind: 'detections' | 'groundTruth') => {
    const seen = new Set<string>()
    sample[kind].forEach((item, index) => {
      if (seen.has(item.id)) {
        errors.push(`${sample.id}.json 的 ${kind}[${index}].id“${item.id}”重复`)
      }
      seen.add(item.id)
    })
  }
  duplicateIds('detections')
  duplicateIds('groundTruth')

  sample.polygons.forEach((polygon, polygonIndex) => {
    polygon.forEach(([x, y], pointIndex) => {
      if (!within(x, y)) {
        errors.push(
          `${sample.id}.json 的 polygons[${polygonIndex}][${pointIndex}] 超出图片 ${sample.width}×${sample.height} 的范围`,
        )
      }
    })
  })

  const checkBox = (kind: 'detections' | 'groundTruth', index: number, box: number[]) => {
    const [x1, y1, x2, y2] = box
    if (!within(x1, y1) || !within(x2, y2)) {
      errors.push(
        `${sample.id}.json 的 ${kind}[${index}].box 超出图片 ${sample.width}×${sample.height} 的范围`,
      )
    }
    if (x2 <= x1 || y2 <= y1) {
      errors.push(
        `${sample.id}.json 的 ${kind}[${index}].box 必须满足 x2 > x1 且 y2 > y1`,
      )
    }
  }

  sample.detections.forEach((detection, index) => checkBox('detections', index, detection.box))
  sample.groundTruth.forEach((item, index) => checkBox('groundTruth', index, item.box))
  return errors
}

const errors: string[] = []
const cardsRead = await readCards()
errors.push(...cardsRead.errors)
const cardIds = new Set<string>()

if (cardsRead.body !== undefined) {
  const parsedCards = knowledgeCardsSchema.safeParse(cardsRead.body)
  if (!parsedCards.success) {
    errors.push(...formatZodError('cards.json', parsedCards.error))
  } else {
    for (const card of parsedCards.data) {
      cardIds.add(card.id)
    }
    const referencedIds = new Set<string>([
      ...Object.values(ISSUE_CARD_IDS).flat(),
      ...Object.values(CORRECTION_CARD_IDS).flat(),
    ])
    for (const id of referencedIds) {
      if (!cardIds.has(id)) {
        errors.push(`cards.json 缺少代码引用的知识点卡片“${id}”`)
      }
    }
  }
}

const feedbackRead = await readFeedbackTemplates()
errors.push(...feedbackRead.errors)
let feedbackPairCount = 0
let summaryFeedbackCount = 0

if (feedbackRead.body !== undefined) {
  const parsedFeedback = feedbackTemplatesSchema.safeParse(feedbackRead.body)
  if (!parsedFeedback.success) {
    errors.push(
      ...formatZodError('feedback_templates.json', parsedFeedback.error),
    )
  } else {
    feedbackPairCount =
      Object.keys(parsedFeedback.data.box).length +
      Object.keys(parsedFeedback.data.occupancy).length
    summaryFeedbackCount = Object.keys(parsedFeedback.data.summary).length
    errors.push(...checkFeedbackPlaceholders(feedbackRead.body))
  }
}

const lessonsRead = await readLessons()
errors.push(...lessonsRead.errors)
let lessonSectionCount = 0
if (lessonsRead.body !== undefined) {
  const parsedLessons = lessonContentSchema.safeParse(lessonsRead.body)
  if (!parsedLessons.success) {
    errors.push(...formatZodError('lessons.json', parsedLessons.error))
  } else {
    lessonSectionCount = Object.keys(parsedLessons.data.sections).length
  }
}

const quizRead = await readQuiz()
errors.push(...quizRead.errors)
let quizCount = 0
if (quizRead.body !== undefined) {
  const parsedQuiz = quizSchema.safeParse(quizRead.body)
  if (!parsedQuiz.success) {
    errors.push(...formatZodError('quiz.json', parsedQuiz.error))
  } else {
    quizCount = parsedQuiz.data.length
    // 每道题的 cardId 必须对应真实的知识点卡片，否则答错时没有卡片可看。
    parsedQuiz.data.forEach((question, index) => {
      if (!cardIds.has(question.cardId)) {
        errors.push(
          `quiz.json 第 ${index + 1} 题（${question.id}）的 cardId“${question.cardId}”在 cards.json 里找不到`,
        )
      }
    })
  }
}

const iouRead = await readIouChallenges()
errors.push(...iouRead.errors)
let iouChallengeCount = 0
if (iouRead.body !== undefined) {
  const iouErrors = checkIouChallenges(iouRead.body)
  errors.push(...iouErrors)
  if (iouErrors.length === 0) {
    const items = (iouRead.body as { items?: unknown[] }).items
    iouChallengeCount = Array.isArray(items) ? items.length : 0
  }
}

const indexRead = await readJson('index.json')
errors.push(...indexRead.errors)

let entries: Array<{
  id: string
  title: string
  description: string
  featured: boolean
  errorCase: string | null
  placeholder: boolean
  thumbnail: string
}> = []

if (indexRead.body !== undefined) {
  const parsedIndex = sampleIndexSchema.safeParse(indexRead.body)
  if (!parsedIndex.success) {
    errors.push(...formatZodError('index.json', parsedIndex.error))
  } else {
    entries = parsedIndex.data
  }
}

const ids = new Map<string, number>()
for (const entry of entries) {
  ids.set(entry.id, (ids.get(entry.id) ?? 0) + 1)
}
for (const [id, count] of ids) {
  if (count > 1) {
    errors.push(`index.json 的 id“${id}”出现了 ${count} 次，id 不能重复`)
  }
}
if (entries.length > 0 && !entries.some((entry) => entry.featured)) {
  errors.push('index.json 至少需要 1 个 featured 为 true 的示例，供首页案例区使用')
}

let files: string[]
try {
  files = (await readdir(SAMPLES_DIR))
    .filter((fileName) => fileName.endsWith('.json') && fileName !== 'index.json')
    .sort()
} catch {
  console.error(`找不到示例目录：${SAMPLES_DIR}`)
  process.exit(1)
}

const indexedSamples = new Set(entries.map((entry) => entry.id))
for (const fileName of files) {
  const id = path.basename(fileName, '.json')
  if (!indexedSamples.has(id)) {
    errors.push(`${fileName} 没有出现在 index.json 中`)
  }
}

for (const entry of entries) {
  const fileName = `${entry.id}.json`
  if (!files.includes(fileName)) {
    errors.push(`index.json 中的 ${entry.id} 没有对应的 ${fileName}`)
    continue
  }

  const sampleRead = await readJson(fileName)
  if (sampleRead.errors.length > 0) {
    errors.push(...sampleRead.errors)
    continue
  }
  const parsedSample = sampleSchema.safeParse(sampleRead.body)
  if (!parsedSample.success) {
    errors.push(...formatZodError(fileName, parsedSample.error))
    continue
  }

  const sample = parsedSample.data
  if (sample.id !== entry.id) {
    errors.push(`${fileName} 的 id 是“${sample.id}”，与 index.json 的 id“${entry.id}”不一致`)
  }
  if (sample.title !== entry.title) {
    errors.push(`${fileName} 的 title 与 index.json 不一致`)
  }
  if (sample.description !== entry.description) {
    errors.push(`${fileName} 的 description 与 index.json 不一致`)
  }
  if (sample.featured !== entry.featured) {
    errors.push(`${fileName} 的 featured 与 index.json 不一致`)
  }
  if (sample.errorCase !== entry.errorCase) {
    errors.push(`${fileName} 的 errorCase 与 index.json 不一致`)
  }
  if (sample.placeholder !== entry.placeholder) {
    errors.push(`${fileName} 的 placeholder 与 index.json 不一致`)
  }
  if (sample.image !== entry.thumbnail) {
    errors.push(`${fileName} 的 image 与 index.json 的 thumbnail 不一致`)
  }

  // compareSample 对 cardOverrides 是“整组替换”，因此覆盖值里的每个 id
  // 都必须真实存在；否则页面会只剩红 ✕、卡片组为空。
  for (const [targetId, overrideIds] of Object.entries(sample.cardOverrides ?? {})) {
    overrideIds.forEach((cardId, index) => {
      if (!cardIds.has(cardId)) {
        errors.push(
          `${fileName} 的 cardOverrides.${targetId}[${index}] 引用了不存在的知识点卡片“${cardId}”`,
        )
      }
    })
  }

  let actual: ImageSize | null = null
  try {
    actual = await imageSize(sample.image)
  } catch {
    errors.push(`${fileName} 的 image“${sample.image}”不存在`)
  }
  if (actual) {
    if (actual.width !== sample.width || actual.height !== sample.height) {
      const orientationNote =
        actual.orientation && actual.orientation !== 1
          ? `（已按 EXIF Orientation=${actual.orientation} 校正）`
          : ''
      errors.push(
        `${fileName} 的 width/height 写的是 ${sample.width}×${sample.height}，图片实际是 ${actual.width}×${actual.height}${orientationNote}`,
      )
    }
  } else if (errors.every((message) => !message.includes(sample.image))) {
    errors.push(`${fileName} 的 image“${sample.image}”不是能读取的 JPG 或 PNG`)
  }

  errors.push(...checkGeometry(sample))
}

if (errors.length > 0) {
  console.error('内容校验失败：')
  for (const message of errors) {
    console.error(`- ${message}`)
  }
  process.exitCode = 1
} else {
  console.log(
    `内容校验通过：${entries.length} 个示例、${cardIds.size} 张知识点卡片、${feedbackPairCount} 组题目反馈、${summaryFeedbackCount} 条总结反馈、${lessonSectionCount} 个教学小节、${quizCount} 道测验题、${iouChallengeCount} 组 IoU 估计题；index.json、示例 JSON、图片、宽高、卡片 id 引用、模板占位符、lessons.json、quiz.json 和 iou_challenges.json 全部一致。`,
  )
}
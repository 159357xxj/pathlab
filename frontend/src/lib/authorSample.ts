// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-23，R4B；修改：R4B-fix1 2026-11-23；修改：R4B-fix2 2026-11-24；修改：R7 2026-11-28
/**
 * /author 示例制作工具的数据整理函数。
 * 页面只负责收集用户操作；标准类别、框缩放、导出校验和 index 条目都在这里生成，
 * 方便单元测试，也避免把 JSON 规则写散在组件里。
 */
import { z } from 'zod'

import {
  CONF_FLOOR,
  COCO_CLASS_NAMES,
  COCO_CLASS_WHITELIST,
  DISPLAY_CLASS_WHITELIST,
} from '../config/detection'
import {
  detectionTargetSchema,
  sampleSchema,
  type DetectionTargetData,
  type ErrorCase,
  type GroundTruth,
  type Occupies,
  type Sample,
  type SampleIndexEntry,
} from '../content/schema'
import { formatZodError } from '../content/validationMessages'
import type { SampleComparison } from './compare'
import { compareSample } from './compare'
import { applyLiveOccupancy } from './detectionResults'
import { clampPoint, iou, type Box, type Point } from './geometry'
import type { TrackPolygon } from '../store/caseStore'

export type ImageExtension = 'jpg' | 'png'

export interface AuthorCategory {
  value: string
  label: string
  group: 'model' | 'unknown'
}

/**
 * COCO 80 类的中文名。只用于“其他”输入框辨认类别，不改变检测页只展示 12 类的规则。
 * 未收录或无法确认的中文名会保持中性的“类别待确认”，不能一律说模型不认识。
 */
const COCO_ZH_LABELS: Readonly<Record<string, string>> = {
  person: '行人',
  bicycle: '自行车',
  car: '汽车',
  motorcycle: '摩托车',
  airplane: '飞机',
  bus: '公交车',
  train: '火车',
  truck: '卡车',
  boat: '船',
  'traffic light': '红绿灯',
  'fire hydrant': '消防栓',
  'stop sign': '停车标志',
  'parking meter': '停车计时器',
  bench: '长椅',
  bird: '鸟',
  cat: '猫',
  dog: '狗',
  horse: '马',
  sheep: '羊',
  cow: '牛',
  elephant: '大象',
  bear: '熊',
  zebra: '斑马',
  giraffe: '长颈鹿',
  backpack: '背包',
  umbrella: '雨伞',
  handbag: '手提包',
  tie: '领带',
  suitcase: '行李箱',
  frisbee: '飞盘',
  skis: '滑雪板',
  snowboard: '单板滑雪板',
  'sports ball': '球',
  kite: '风筝',
  'baseball bat': '棒球棒',
  'baseball glove': '棒球手套',
  skateboard: '滑板',
  surfboard: '冲浪板',
  'tennis racket': '网球拍',
  bottle: '瓶子',
  'wine glass': '酒杯',
  cup: '杯子',
  fork: '叉子',
  knife: '刀',
  spoon: '勺子',
  bowl: '碗',
  banana: '香蕉',
  apple: '苹果',
  sandwich: '三明治',
  orange: '橙子',
  broccoli: '西兰花',
  carrot: '胡萝卜',
  'hot dog': '热狗',
  pizza: '披萨',
  donut: '甜甜圈',
  cake: '蛋糕',
  chair: '椅子',
  couch: '沙发',
  'potted plant': '盆栽',
  bed: '床',
  'dining table': '餐桌',
  toilet: '马桶',
  tv: '电视',
  laptop: '笔记本电脑',
  mouse: '鼠标',
  remote: '遥控器',
  keyboard: '键盘',
  'cell phone': '手机',
  microwave: '微波炉',
  oven: '烤箱',
  toaster: '烤面包机',
  sink: '水槽',
  refrigerator: '冰箱',
  book: '书',
  clock: '时钟',
  vase: '花瓶',
  scissors: '剪刀',
  'teddy bear': '泰迪熊',
  'hair drier': '吹风机',
  toothbrush: '牙刷',
}

export const CUSTOM_UNKNOWN_CLASS_NAME = 'custom_unknown'

const KNOWN_NON_COCO_CLASS_NAMES = new Set([
  'traffic_cone',
  'trash_can',
  'construction_barrier',
  'stone_bollard',
  CUSTOM_UNKNOWN_CLASS_NAME,
])

function normalizeCategoryText(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ')
}

/** 12 个网站白名单类别与 4 个 COCO 不认识的常见障碍；第 5 个是“其他”。 */
export const AUTHOR_CATEGORIES: readonly AuthorCategory[] = [
  { value: 'person', label: '行人', group: 'model' },
  { value: 'bicycle', label: '自行车', group: 'model' },
  { value: 'motorcycle', label: '摩托车 / 电动车', group: 'model' },
  { value: 'car', label: '汽车', group: 'model' },
  { value: 'bus', label: '公交车', group: 'model' },
  { value: 'truck', label: '卡车', group: 'model' },
  { value: 'bench', label: '长椅', group: 'model' },
  { value: 'chair', label: '椅子', group: 'model' },
  { value: 'potted plant', label: '盆栽', group: 'model' },
  { value: 'fire hydrant', label: '消防栓', group: 'model' },
  { value: 'suitcase', label: '行李箱', group: 'model' },
  { value: 'dog', label: '狗', group: 'model' },
  { value: 'traffic_cone', label: '锥桶', group: 'unknown' },
  { value: 'trash_can', label: '垃圾桶', group: 'unknown' },
  { value: 'construction_barrier', label: '施工围挡', group: 'unknown' },
  { value: 'stone_bollard', label: '石墩', group: 'unknown' },
  { value: 'other', label: '其他', group: 'unknown' },
] as const

export const MODEL_CATEGORIES = AUTHOR_CATEGORIES.filter(
  (category) => category.group === 'model',
)
export const UNKNOWN_CATEGORIES = AUTHOR_CATEGORIES.filter(
  (category) => category.group === 'unknown',
)

const CATEGORY_BY_VALUE = new Map(
  AUTHOR_CATEGORIES.map((category) => [category.value, category]),
)

const CUSTOM_CATEGORY_LOOKUP = new Map<
  string,
  { class_name: string; label_zh: string }
>()
for (const className of COCO_CLASS_NAMES) {
  const label = COCO_ZH_LABELS[className] ?? className
  CUSTOM_CATEGORY_LOOKUP.set(normalizeCategoryText(className), {
    class_name: className,
    label_zh: label,
  })
  CUSTOM_CATEGORY_LOOKUP.set(normalizeCategoryText(label), {
    class_name: className,
    label_zh: label,
  })
}
for (const category of AUTHOR_CATEGORIES) {
  if (category.value === 'other') {
    continue
  }
  CUSTOM_CATEGORY_LOOKUP.set(normalizeCategoryText(category.label), {
    class_name: category.value,
    label_zh: category.label,
  })
  CUSTOM_CATEGORY_LOOKUP.set(normalizeCategoryText(category.value), {
    class_name: category.value,
    label_zh: category.label,
  })
}
CUSTOM_CATEGORY_LOOKUP.set('电动车', {
  class_name: 'motorcycle',
  label_zh: '摩托车 / 电动车',
})
CUSTOM_CATEGORY_LOOKUP.set('摩托车/电动车', {
  class_name: 'motorcycle',
  label_zh: '摩托车 / 电动车',
})

export const OCCUPANCY_OPTIONS: ReadonlyArray<{ value: Occupies; label: string }> = [
  { value: 'yes', label: '占用' },
  { value: 'no', label: '不占用' },
  { value: 'unsure', label: '说不准' },
]

export const ERROR_CASE_OPTIONS: ReadonlyArray<{
  value: ErrorCase
  label: string
}> = [
  { value: 'missed', label: '漏检' },
  { value: 'false_positive', label: '误检' },
  { value: 'occlusion', label: '遮挡' },
  { value: 'bad_polygon', label: '盲道标注不准' },
  { value: 'unknown_class', label: '模型不认识的物体' },
]

export const KNOWLEDGE_POINT_LABELS: Readonly<Record<string, string>> = {
  'false-positive': '误检：AI 多画了框',
  missed: '漏检：AI 没找到真实障碍',
  'unknown-class': '模型不认识的物体（COCO 类别限制）',
  class: '类别判断与 12 类展示范围',
  iou: 'IoU 与框的位置偏差',
  'ground-point': '接地点与占用判断',
  polygon: '盲道区域标注',
}

export interface AuthorMeta {
  id: string
  title: string
  description: string
  featured: boolean
  errorCase: ErrorCase | null
  errorExplanation: string
  placeholder: boolean
}

export const DEFAULT_AUTHOR_META: AuthorMeta = {
  id: 'sample-03',
  title: '',
  description: '',
  featured: false,
  errorCase: null,
  errorExplanation: '',
  placeholder: false,
}

export function nextSampleId(existingIds: readonly string[]): string {
  const used = new Set(existingIds)
  for (let index = 1; index <= 99; index += 1) {
    const id = `sample-${String(index).padStart(2, '0')}`
    if (!used.has(id)) {
      return id
    }
  }
  return 'sample-99'
}

export function imageExtensionForFile(
  file: Pick<File, 'name' | 'type'> | null,
): ImageExtension {
  if (!file) {
    return 'jpg'
  }
  const nameSaysPng = /\.png$/i.test(file.name)
  return file.type === 'image/png' || nameSaysPng ? 'png' : 'jpg'
}

export function imageFileNameForId(id: string, extension: ImageExtension): string {
  return `${id}.${extension}`
}

export function categoryLabelFor(value: string): string {
  return CATEGORY_BY_VALUE.get(value)?.label ?? '其他'
}

export function categorySelectValue(groundTruth: GroundTruth): string {
  return CATEGORY_BY_VALUE.has(groundTruth.class_name)
    ? groundTruth.class_name
    : 'other'
}

/** 把“其他”输入框的文字解析成已知类别；无法确认时保留中性的 other。 */
export function resolveCustomCategory(
  value: string,
): Pick<GroundTruth, 'class_name' | 'label_zh'> {
  const trimmed = value.trim()
  if (!trimmed) {
    return { class_name: 'other', label_zh: '' }
  }
  const known = CUSTOM_CATEGORY_LOOKUP.get(normalizeCategoryText(trimmed))
  if (known) {
    return { ...known }
  }
  return { class_name: 'other', label_zh: trimmed }
}

export type CustomCategoryKind =
  | 'display'
  | 'coco-undisplayed'
  | 'custom-unknown'
  | 'unconfirmed'

export interface CustomCategoryInfo {
  kind: CustomCategoryKind
  badge: string | null
  description: string
}

/**
 * 类别解释必须区分四种情况：
 * 网站展示的 12 类；COCO 认识但网站未展示；COCO 不认识的常见障碍；未确认名称。
 */
export function customCategoryInfo(
  groundTruth: GroundTruth,
): CustomCategoryInfo {
  const label = groundTruth.label_zh.trim() || '其他障碍物'
  if (DISPLAY_CLASS_WHITELIST.has(groundTruth.class_name)) {
    return { kind: 'display', badge: null, description: '' }
  }
  if (COCO_CLASS_WHITELIST.has(groundTruth.class_name)) {
    return {
      kind: 'coco-undisplayed',
      badge: 'COCO 认识 · 网站未展示',
      description: `模型认识“${label}”（COCO 80 类），但网站只展示其中的 12 类，所以不会显示它。`,
    }
  }
  if (KNOWN_NON_COCO_CLASS_NAMES.has(groundTruth.class_name)) {
    return {
      kind: 'custom-unknown',
      badge: 'COCO 不认识',
      description: `“${label}”不在 COCO 80 类里，模型没有这个概念。`,
    }
  }
  return {
    kind: 'unconfirmed',
    badge: '类别待确认',
    description: `“${label}”还没有匹配到已知的 COCO 类别，不能断定模型是否认识它。`,
  }
}

/** 切换类别时同步英文键和中文标签；“其他”保留组员自己填写的名称。 */
export function applyCategory(
  groundTruth: GroundTruth,
  value: string,
): GroundTruth {
  if (value === 'other') {
    return {
      ...groundTruth,
      class_name: 'other',
      label_zh:
        groundTruth.class_name === 'other' && groundTruth.label_zh.trim()
          ? groundTruth.label_zh
          : '其他障碍物',
    }
  }
  const category = CATEGORY_BY_VALUE.get(value)
  if (!category) {
    return groundTruth
  }
  return { ...groundTruth, class_name: category.value, label_zh: category.label }
}

function nextGroundTruthId(items: readonly GroundTruth[]): string {
  let maximum = 0
  for (const item of items) {
    const match = /^g(\d+)$/.exec(item.id)
    if (match) {
      maximum = Math.max(maximum, Number(match[1]))
    }
  }
  return `g${maximum + 1}`
}

const STATUS_TO_OCCUPIES: Record<
  DetectionTargetData['status'],
  Occupies
> = {
  suspected: 'yes',
  review: 'unsure',
  clear: 'no',
  undetermined: 'unsure',
}

export function groundTruthFromDetection(
  detection: DetectionTargetData,
  existing: readonly GroundTruth[],
): GroundTruth {
  return {
    id: nextGroundTruthId(existing),
    class_name: detection.class_name,
    label_zh: detection.label_zh,
    box: [...detection.box],
    occupies: STATUS_TO_OCCUPIES[detection.status],
    note: '采纳 AI 框；请确认占用判断并补充说明。',
  }
}

export function groundTruthFromBox(
  box: Box,
  existing: readonly GroundTruth[],
): GroundTruth {
  return {
    id: nextGroundTruthId(existing),
    class_name: 'person',
    label_zh: '行人',
    box: [...box],
    occupies: 'unsure',
    note: '',
  }
}

export function detectionLooksAdopted(
  detection: DetectionTargetData,
  groundTruth: readonly GroundTruth[],
): boolean {
  return groundTruth.some(
    (item) =>
      item.class_name === detection.class_name &&
      iou(detection.box, item.box) >= 0.98,
  )
}

export type BoxHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w'

export const BOX_HANDLES: readonly BoxHandle[] = [
  'nw',
  'n',
  'ne',
  'e',
  'se',
  's',
  'sw',
  'w',
]

export const MIN_BOX_SIZE = 8

export function handlePoint(box: Box, handle: BoxHandle): Point {
  const [left, top, right, bottom] = box
  const x =
    handle === 'nw' || handle === 'w' || handle === 'sw'
      ? left
      : handle === 'ne' || handle === 'e' || handle === 'se'
        ? right
        : (left + right) / 2
  const y =
    handle === 'nw' || handle === 'n' || handle === 'ne'
      ? top
      : handle === 'sw' || handle === 's' || handle === 'se'
        ? bottom
        : (top + bottom) / 2
  return { x, y }
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(Math.max(value, minimum), maximum)
}

/** 拖动四角或四边中点时，按被拖动的边更新标准框，并保证框不越界、不反向。 */
export function resizeBox(
  box: Box,
  handle: BoxHandle,
  point: Point,
  imageWidth: number,
  imageHeight: number,
  minimumSize = MIN_BOX_SIZE,
): Box {
  let [left, top, right, bottom] = box
  const x = clamp(point.x, 0, imageWidth)
  const y = clamp(point.y, 0, imageHeight)

  if (handle === 'nw' || handle === 'w' || handle === 'sw') {
    left = clamp(x, 0, right - minimumSize)
  }
  if (handle === 'ne' || handle === 'e' || handle === 'se') {
    right = clamp(x, left + minimumSize, imageWidth)
  }
  if (handle === 'nw' || handle === 'n' || handle === 'ne') {
    top = clamp(y, 0, bottom - minimumSize)
  }
  if (handle === 'sw' || handle === 's' || handle === 'se') {
    bottom = clamp(y, top + minimumSize, imageHeight)
  }

  return [left, top, right, bottom]
}

export function boxFromDrag(
  start: Point,
  end: Point,
  imageWidth: number,
  imageHeight: number,
  minimumSize = MIN_BOX_SIZE,
): Box | null {
  const first = clampPoint(start, imageWidth, imageHeight)
  const second = clampPoint(end, imageWidth, imageHeight)
  const box: Box = [
    Math.min(first.x, second.x),
    Math.min(first.y, second.y),
    Math.max(first.x, second.x),
    Math.max(first.y, second.y),
  ]
  if (
    box[2] - box[0] < minimumSize ||
    box[3] - box[1] < minimumSize
  ) {
    return null
  }
  return box
}

export function roundBox(box: Box): [number, number, number, number] {
  return box.map((value) => Math.round(value * 10) / 10) as [
    number,
    number,
    number,
    number,
  ]
}

function roundPoint(point: Point): [number, number] {
  return [
    Math.round(point.x * 10) / 10,
    Math.round(point.y * 10) / 10,
  ]
}

export interface AuthorPreviewSummary {
  aiCount: number
  groundTruthCount: number
  falsePositive: number
  missed: number
  offset: number
  wrongClass: number
  occupancyMismatch: number
  unknownClass: number
  knowledgePoints: Array<{ id: string; label: string }>
}

export interface AuthorPreview {
  liveDetections: DetectionTargetData[]
  comparison: SampleComparison
  summary: AuthorPreviewSummary
}

function previewSample(
  polygons: readonly TrackPolygon[],
  detections: readonly DetectionTargetData[],
  groundTruth: readonly GroundTruth[],
): Sample {
  return {
    id: 'sample-99',
    title: '示例制作预览',
    description: '仅用于 /author 实时比对，不会导出。',
    image: 'sample-99.jpg',
    width: 1,
    height: 1,
    featured: false,
    errorCase: null,
    placeholder: false,
    polygons: polygons.map((polygon) =>
      polygon.points.map((point) => [point.x, point.y] as [number, number]),
    ),
    detections: detections.map((detection) => ({ ...detection })),
    groundTruth: groundTruth.map((item) => ({ ...item, box: [...item.box] })),
  }
}

export function buildAuthorPreview(
  polygons: readonly TrackPolygon[],
  detections: readonly DetectionTargetData[] | null,
  groundTruth: readonly GroundTruth[],
): AuthorPreview {
  const liveDetections = detections
    ? applyLiveOccupancy(detections, polygons)
    : []
  const comparison = compareSample(
    previewSample(polygons, liveDetections, groundTruth),
    liveDetections,
    CONF_FLOOR,
  )
  const knowledgePoints = [
    ...new Set(
      [
        ...comparison.detections.flatMap((item) => item.cards),
        ...comparison.groundTruth.flatMap((item) => {
          const cards =
            customCategoryInfo(item.groundTruth).kind === 'unconfirmed'
              ? item.cards.filter((card) => card !== 'unknown-class')
              : item.cards
          return cards
        }),
      ],
    ),
  ].map((id) => ({
    id,
    label: KNOWLEDGE_POINT_LABELS[id] ?? id,
  }))

  return {
    liveDetections,
    comparison,
    summary: {
      aiCount: liveDetections.length,
      groundTruthCount: groundTruth.length,
      falsePositive: comparison.detections.filter(
        (item) => item.judgement === 'false_positive',
      ).length,
      missed: comparison.groundTruth.filter((item) =>
        item.issues.includes('missed'),
      ).length,
      offset: comparison.detections.filter(
        (item) => item.judgement === 'offset',
      ).length,
      wrongClass: comparison.detections.filter(
        (item) => item.judgement === 'wrong_class',
      ).length,
      occupancyMismatch: comparison.detections.filter(
        (item) => item.occupancy?.matches === false,
      ).length,
      unknownClass: comparison.groundTruth.filter(
        (item) =>
          item.issues.includes('unknown_class') &&
          customCategoryInfo(item.groundTruth).kind === 'custom-unknown',
      ).length,
      knowledgePoints,
    },
  }
}

function tagsFor(meta: AuthorMeta): string[] {
  const tags: string[] = []
  if (meta.errorCase) {
    tags.push('含 AI 错误')
  }
  if (meta.placeholder) {
    tags.push('占位')
  }
  if (meta.featured) {
    tags.push('首页精选')
  }
  if (tags.length === 0) {
    tags.push('预设示例')
  }
  return tags
}

export function buildAuthorIndexEntry(
  meta: AuthorMeta,
  extension: ImageExtension,
): SampleIndexEntry {
  return {
    id: meta.id,
    title: meta.title.trim(),
    description: meta.description.trim(),
    tags: tagsFor(meta),
    featured: meta.featured,
    errorCase: meta.errorCase,
    placeholder: meta.placeholder,
    thumbnail: imageFileNameForId(meta.id, extension),
  }
}

export interface BuildAuthorSampleInput {
  meta: AuthorMeta
  extension: ImageExtension
  width: number
  height: number
  polygons: readonly TrackPolygon[]
  detections: readonly DetectionTargetData[] | null
  groundTruth: readonly GroundTruth[]
}

export type BuildAuthorSampleResult =
  | {
      ok: true
      sample: Sample
      indexEntry: SampleIndexEntry
      json: string
    }
  | { ok: false; errors: string[] }

/** 导出前的完整检查；只有这里成功，才会触发浏览器下载。 */
export function buildAuthorSample(
  input: BuildAuthorSampleInput,
): BuildAuthorSampleResult {
  const errors: string[] = []
  const title = input.meta.title.trim()
  const description = input.meta.description.trim()

  if (input.width <= 0 || input.height <= 0) {
    errors.push('请先选择一张照片。')
  }
  if (!/^sample-\d{2}$/.test(input.meta.id)) {
    errors.push('示例编号要写成 sample-03 这样的格式（两位数字）。')
  }
  if (!title) {
    errors.push('请填写标题。')
  }
  if (!description) {
    errors.push('请填写说明。')
  }
  if (input.polygons.length === 0) {
    errors.push('请至少画一个盲道区域。')
  }
  if (input.detections === null) {
    errors.push('请先点“运行检测”，把 AI 结果保存下来。')
  }
  if (input.groundTruth.length === 0) {
    errors.push('请至少制作一个标准框。')
  }
  if (input.meta.errorCase !== null && !input.meta.errorExplanation.trim()) {
    errors.push('选择了错误类型后，请填写“错误说明”。')
  }
  for (const item of input.groundTruth) {
    if (item.class_name === 'other') {
      errors.push(
        `标准框 ${item.id} 的类别还未确认：请核对 COCO 80 类，或勾选“确认模型不认识”后再导出。`,
      )
    } else if (
      !item.label_zh.trim() ||
      item.label_zh.trim() === '其他障碍物'
    ) {
      errors.push(`标准框 ${item.id} 的类别名称不能为空或只写“其他障碍物”。`)
    }
  }

  const withinImage = (x: number, y: number) =>
    x >= 0 && y >= 0 && x <= input.width && y <= input.height
  input.polygons.forEach((polygon, polygonIndex) => {
    polygon.points.forEach((point, pointIndex) => {
      if (!withinImage(point.x, point.y)) {
        errors.push(
          `盲道区域 ${polygonIndex + 1} 的顶点 ${pointIndex + 1} 超出照片范围。`,
        )
      }
    })
  })

  const seenDetectionIds = new Set<string>()
  const allDetections = input.detections ?? []
  allDetections.forEach((detection, index) => {
    if (seenDetectionIds.has(detection.id)) {
      errors.push(`AI 结果 id“${detection.id}”重复。`)
    }
    seenDetectionIds.add(detection.id)
    const [x1, y1, x2, y2] = detection.box
    if (!withinImage(x1, y1) || !withinImage(x2, y2)) {
      errors.push(`AI 结果 ${index + 1} 的框超出照片范围。`)
    }
    if (x2 <= x1 || y2 <= y1) {
      errors.push(`AI 结果 ${index + 1} 的框必须满足右下角大于左上角。`)
    }
  })

  const seenGroundTruthIds = new Set<string>()
  input.groundTruth.forEach((item, index) => {
    if (seenGroundTruthIds.has(item.id)) {
      errors.push(`标准框 id“${item.id}”重复。`)
    }
    seenGroundTruthIds.add(item.id)
    const [x1, y1, x2, y2] = item.box
    if (!withinImage(x1, y1) || !withinImage(x2, y2)) {
      errors.push(`标准框 ${index + 1} 的框超出照片范围。`)
    }
    if (x2 <= x1 || y2 <= y1) {
      errors.push(`标准框 ${index + 1} 的框必须满足右下角大于左上角。`)
    }
  })

  if (errors.length > 0) {
    return { ok: false, errors }
  }

  const sampleBody = {
    id: input.meta.id,
    title,
    description,
    image: imageFileNameForId(input.meta.id, input.extension),
    width: input.width,
    height: input.height,
    featured: input.meta.featured,
    errorCase: input.meta.errorCase,
    placeholder: input.meta.placeholder,
    polygons: input.polygons.map((polygon) =>
      polygon.points.map(roundPoint),
    ),
    detections: (input.detections ?? []).map((detection) => ({
      ...detection,
      box: roundBox(detection.box),
      ground_point: [
        Math.round(detection.ground_point[0] * 10) / 10,
        Math.round(detection.ground_point[1] * 10) / 10,
      ],
      overlap_ratio: Math.round(detection.overlap_ratio * 10000) / 10000,
    })),
    groundTruth: input.groundTruth.map((item) => ({
      ...item,
      label_zh: item.label_zh.trim(),
      box: roundBox(item.box),
      note: item.note.trim(),
    })),
    ...(input.meta.errorCase !== null
      ? { errorExplanation: input.meta.errorExplanation.trim() }
      : {}),
  }

  const parsed = sampleSchema.safeParse(sampleBody)
  if (!parsed.success) {
    return {
      ok: false,
      errors: formatZodError('导出的示例', parsed.error),
    }
  }

  return {
    ok: true,
    sample: parsed.data,
    indexEntry: buildAuthorIndexEntry(input.meta, input.extension),
    json: `${JSON.stringify(parsed.data, null, 2)}\n`,
  }
}

const draftSchema = z.object({
  title: z.string().optional(),
  description: z.string().optional(),
  image: z
    .union([
      z.string(),
      z.object({
        width: z.number().int().positive(),
        height: z.number().int().positive(),
      }),
    ])
    .optional(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  polygons: z.array(z.array(z.tuple([z.number(), z.number()])).min(3)).optional(),
  detections: z.array(detectionTargetSchema),
})

export interface AuthorDraft {
  title: string
  description: string
  polygons: Point[][]
  detections: DetectionTargetData[]
  width: number | null
  height: number | null
}

export type ParseAuthorDraftResult =
  | { ok: true; draft: AuthorDraft }
  | { ok: false; errors: string[] }

/** 读取开发者预生成的草稿：允许只有 AI 结果，不需要标准答案。 */
export function parseAuthorDraft(
  body: unknown,
  photo: { width: number; height: number },
): ParseAuthorDraftResult {
  const parsed = draftSchema.safeParse(body)
  if (!parsed.success) {
    return {
      ok: false,
      errors: formatZodError('草稿 JSON', parsed.error),
    }
  }

  const imageSize =
    typeof parsed.data.image === 'object' ? parsed.data.image : null
  const width = parsed.data.width ?? imageSize?.width ?? null
  const height = parsed.data.height ?? imageSize?.height ?? null
  if (
    width !== null &&
    height !== null &&
    (width !== photo.width || height !== photo.height)
  ) {
    return {
      ok: false,
      errors: [
        `草稿记录的照片是 ${width}×${height}，当前选中的照片是 ${photo.width}×${photo.height}，请选同名照片。`,
      ],
    }
  }

  return {
    ok: true,
    draft: {
      title: parsed.data.title ?? '',
      description: parsed.data.description ?? '',
      polygons: (parsed.data.polygons ?? []).map((polygon) =>
        polygon.map(([x, y]) => ({ x, y })),
      ),
      detections: parsed.data.detections,
      width,
      height,
    },
  }
}

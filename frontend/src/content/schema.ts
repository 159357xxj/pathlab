// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-22，R4A；修改：R4A-fix1 2026-11-22
/**
 * 预设示例的数据契约。
 * 示例文件由组员手工准备，检测页、练习和首页都按这里的结构读取。
 * 坐标单位一律是原图像素；图片宽高必须与真实文件一致。
 */
import { z } from 'zod'

export const OCCUPIES_VALUES = ['yes', 'no', 'unsure'] as const
export const ERROR_CASE_VALUES = [
  'missed',
  'false_positive',
  'occlusion',
  'bad_polygon',
  'unknown_class',
] as const

export type Occupies = (typeof OCCUPIES_VALUES)[number]
export type ErrorCase = (typeof ERROR_CASE_VALUES)[number]

const textSchema = z.string({
  error: (issue) => (issue.input === undefined ? '缺少必填字段' : '必须是文字'),
})
const nonEmptyTextSchema = textSchema.min(1, '不能为空')
const numberSchema = z.number({
  error: (issue) => (issue.input === undefined ? '缺少必填字段' : '必须是数字'),
})
const booleanSchema = z.boolean({
  error: (issue) =>
    issue.input === undefined ? '缺少必填字段' : '必须是 true 或 false',
})
function requiredArray<T extends z.ZodType>(item: T) {
  return z.array(item, {
    error: (issue) =>
      issue.input === undefined ? '缺少必填字段' : '必须是数组',
  })
}
const pointSchema = z.tuple([numberSchema, numberSchema])
const boxSchema = z.tuple([numberSchema, numberSchema, numberSchema, numberSchema])

export const detectionTargetSchema = z.object({
  id: nonEmptyTextSchema,
  class_name: nonEmptyTextSchema,
  label_zh: nonEmptyTextSchema,
  confidence: numberSchema.min(0, '不能小于 0').max(1, '不能大于 1'),
  box: boxSchema,
  ground_point: pointSchema,
  overlap_ratio: numberSchema.min(0, '不能小于 0').max(1, '不能大于 1'),
  status: z.enum(
    ['suspected', 'review', 'clear', 'undetermined'],
    '只能是 suspected、review、clear 或 undetermined',
  ),
  reason: textSchema,
})

export const groundTruthSchema = z.object({
  id: nonEmptyTextSchema,
  class_name: nonEmptyTextSchema,
  label_zh: nonEmptyTextSchema,
  box: boxSchema,
  occupies: z.enum(OCCUPIES_VALUES, '只能是 yes、no 或 unsure'),
  note: textSchema,
})

export const sampleFeedbackSchema = z.object({
  box: z.object({
    right: textSchema,
    wrong: textSchema,
  }),
  occupancy: z.object({
    right: textSchema,
    wrong: textSchema,
  }),
})

export const sampleSchema = z
  .object({
    id: textSchema.regex(/^sample-\d{2}$/, 'id 必须写成 sample-01 这样的格式'),
    title: nonEmptyTextSchema,
    description: nonEmptyTextSchema,
    image: textSchema.regex(
      /^[A-Za-z0-9._-]+\.(?:jpg|jpeg|png)$/i,
      'image 必须是 samples 目录内的 JPG 或 PNG 文件名',
    ),
    width: numberSchema.int('必须是整数').positive('必须大于 0'),
    height: numberSchema.int('必须是整数').positive('必须大于 0'),
    featured: booleanSchema,
    errorCase: z
      .enum(
        ERROR_CASE_VALUES,
        '只能是 null、missed、false_positive、occlusion、bad_polygon 或 unknown_class',
      )
      .nullable(),
    placeholder: booleanSchema,
    polygons: requiredArray(z.array(pointSchema).min(3, '每个盲道多边形至少需要 3 个顶点')).min(
      1,
      '至少需要 1 个盲道多边形',
    ),
    detections: requiredArray(detectionTargetSchema),
    groundTruth: requiredArray(groundTruthSchema).min(1, '至少需要 1 条标准答案'),
    feedback: z.record(z.string(), sampleFeedbackSchema).optional(),
    cardOverrides: z
      .record(z.string(), requiredArray(nonEmptyTextSchema))
      .optional(),
    errorExplanation: textSchema.optional(),
  })
  .superRefine((sample, context) => {
    if (sample.errorCase !== null && !sample.errorExplanation?.trim()) {
      context.addIssue({
        code: 'custom',
        path: ['errorExplanation'],
        message: 'errorCase 不为 null 时必须填写 errorExplanation',
      })
    }
  })

export const sampleIndexEntrySchema = z.object({
  id: textSchema.regex(/^sample-\d{2}$/, 'id 必须写成 sample-01 这样的格式'),
  title: nonEmptyTextSchema,
  description: nonEmptyTextSchema,
  tags: requiredArray(nonEmptyTextSchema),
  featured: booleanSchema,
  errorCase: z
    .enum(
      ERROR_CASE_VALUES,
      '只能是 null、missed、false_positive、occlusion、bad_polygon 或 unknown_class',
    )
    .nullable(),
  placeholder: booleanSchema,
  thumbnail: textSchema.regex(
    /^[A-Za-z0-9._-]+\.(?:jpg|jpeg|png)$/i,
    'thumbnail 必须是 samples 目录内的 JPG 或 PNG 文件名',
  ),
})

/** index.json 的顶层就是示例列表，不额外包一层对象，方便组员手工维护。 */
export const sampleIndexSchema = z
  .array(sampleIndexEntrySchema)
  .min(1, 'index.json 至少需要 1 个示例')

export type DetectionTargetData = z.infer<typeof detectionTargetSchema>
export type GroundTruth = z.infer<typeof groundTruthSchema>
export type SampleFeedback = z.infer<typeof sampleFeedbackSchema>
export type Sample = z.infer<typeof sampleSchema>
export type SampleIndexEntry = z.infer<typeof sampleIndexEntrySchema>
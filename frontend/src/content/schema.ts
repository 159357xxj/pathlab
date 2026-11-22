// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-22，R4A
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

const pointSchema = z.tuple([z.number(), z.number()])
const boxSchema = z.tuple([z.number(), z.number(), z.number(), z.number()])

export const detectionTargetSchema = z.object({
  id: z.string().min(1),
  class_name: z.string().min(1),
  label_zh: z.string().min(1),
  confidence: z.number().min(0).max(1),
  box: boxSchema,
  ground_point: pointSchema,
  overlap_ratio: z.number().min(0).max(1),
  status: z.enum(
    ['suspected', 'review', 'clear', 'undetermined'],
    '只能是 suspected、review、clear 或 undetermined',
  ),
  reason: z.string(),
})

export const groundTruthSchema = z.object({
  id: z.string().min(1),
  class_name: z.string().min(1),
  label_zh: z.string().min(1),
  box: boxSchema,
  occupies: z.enum(OCCUPIES_VALUES, '只能是 yes、no 或 unsure'),
  note: z.string(),
})

export const sampleFeedbackSchema = z.object({
  box: z.object({
    right: z.string(),
    wrong: z.string(),
  }),
  occupancy: z.object({
    right: z.string(),
    wrong: z.string(),
  }),
})

export const sampleSchema = z
  .object({
    id: z.string().regex(/^sample-\d{2}$/, 'id 必须写成 sample-01 这样的格式'),
    title: z.string().min(1),
    description: z.string().min(1),
    image: z
      .string()
      .regex(/^[A-Za-z0-9._-]+\.(?:jpg|jpeg|png)$/i, 'image 必须是 samples 目录内的 JPG 或 PNG 文件名'),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    featured: z.boolean(),
    errorCase: z
      .enum(
        ERROR_CASE_VALUES,
        '只能是 null、missed、false_positive、occlusion、bad_polygon 或 unknown_class',
      )
      .nullable(),
    placeholder: z.boolean(),
    polygons: z
      .array(z.array(pointSchema).min(3, '每个盲道多边形至少需要 3 个顶点'))
      .min(1, '至少需要 1 个盲道多边形'),
    detections: z.array(detectionTargetSchema),
    groundTruth: z.array(groundTruthSchema).min(1, '至少需要 1 条标准答案'),
    feedback: z.record(z.string(), sampleFeedbackSchema).optional(),
    cardOverrides: z.record(z.string(), z.array(z.string().min(1))).optional(),
    errorExplanation: z.string().optional(),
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
  id: z.string().regex(/^sample-\d{2}$/, 'id 必须写成 sample-01 这样的格式'),
  title: z.string().min(1),
  description: z.string().min(1),
  tags: z.array(z.string().min(1)),
  featured: z.boolean(),
  errorCase: z
    .enum(
      ERROR_CASE_VALUES,
      '只能是 null、missed、false_positive、occlusion、bad_polygon 或 unknown_class',
    )
    .nullable(),
  placeholder: z.boolean(),
  thumbnail: z
    .string()
    .regex(/^[A-Za-z0-9._-]+\.(?:jpg|jpeg|png)$/i, 'thumbnail 必须是 samples 目录内的 JPG 或 PNG 文件名'),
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
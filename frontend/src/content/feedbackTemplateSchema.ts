// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-25，R5B；修改：R5B-fix1 2026-11-25；修改：R7 2026-11-28
/**
 * “先猜后看”反馈语模板的内容契约。
 * 模板按“题目类型 × 正确答案 × 学生对错”组织，正文由组员继续修改；
 * check:content 和单元测试共用这里的规则。
 */
import { z } from 'zod'

export const FEEDBACK_KINDS = ['box', 'occupancy'] as const
export const BOX_FEEDBACK_ANSWERS = [
  'right',
  'offset',
  'wrong_class',
  'false_positive',
] as const
export const OCCUPANCY_FEEDBACK_ANSWERS = ['yes', 'no', 'unsure'] as const
export const FEEDBACK_BRANCHES = [
  'studentRightAiRight',
  'studentRightAiWrong',
  'studentWrongAiRight',
  'studentWrongAiWrong',
] as const
export const FEEDBACK_NOTES = ['missed', 'aiAlsoWrong', 'noReason'] as const
export const FEEDBACK_PLACEHOLDERS = ['label', 'reason', 'iou'] as const
export const SUMMARY_FEEDBACK_KEYS = [
  'allCorrect',
  'mostCorrect',
  'needReview',
] as const

export type FeedbackKind = (typeof FEEDBACK_KINDS)[number]
export type BoxFeedbackAnswer = (typeof BOX_FEEDBACK_ANSWERS)[number]
export type OccupancyFeedbackAnswer = (typeof OCCUPANCY_FEEDBACK_ANSWERS)[number]
export type FeedbackBranch = (typeof FEEDBACK_BRANCHES)[number]
export type FeedbackNoteKey = (typeof FEEDBACK_NOTES)[number]
export type FeedbackPlaceholder = (typeof FEEDBACK_PLACEHOLDERS)[number]
export type SummaryFeedbackKey = (typeof SUMMARY_FEEDBACK_KEYS)[number]

const nonBlank = z
  .string()
  .refine((value) => value.trim().length > 0, '不能为空白')
const maxChars = (limit: number) =>
  nonBlank.refine(
    (value) => Array.from(value).length <= limit,
    `不能超过 ${limit} 字`,
  )

const pairSchema = z
  .object({
    studentRight: maxChars(90),
    studentWrong: maxChars(120),
  })
  .strict()

const titleSchema = maxChars(30)

export const feedbackTemplatesSchema = z
  .object({
    draft: z.boolean({ error: 'draft 只能写 true 或 false' }),
    titles: z
      .object({
        studentRightAiRight: titleSchema,
        studentRightAiWrong: titleSchema,
        studentWrongAiRight: titleSchema,
        studentWrongAiWrong: titleSchema,
      })
      .strict(),
    notes: z
      .object({
        missed: maxChars(40),
        aiAlsoWrong: maxChars(40),
        noReason: maxChars(50),
      })
      .strict(),
    summary: z
      .object({
        allCorrect: maxChars(80),
        mostCorrect: maxChars(80),
        needReview: maxChars(80),
      })
      .strict(),
    box: z
      .object({
        right: pairSchema,
        offset: pairSchema,
        wrong_class: pairSchema,
        false_positive: pairSchema,
      })
      .strict(),
    occupancy: z
      .object({
        yes: pairSchema,
        no: pairSchema,
        unsure: pairSchema,
      })
      .strict(),
  })
  .strict()

export type FeedbackTemplatesData = z.infer<typeof feedbackTemplatesSchema>
export type FeedbackPair = z.infer<typeof pairSchema>
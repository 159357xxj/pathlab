// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R7
/**
 * 互动测验的内容契约。题目全部放在 quiz.json，组件只负责交互；
 * check:content 和单元测试共用这里的规则，组员改题时能拿到中文报错。
 */
import { z } from 'zod'

export const QUIZ_TYPES = ['single', 'judge'] as const
export type QuizType = (typeof QUIZ_TYPES)[number]

export const QUIZ_MIN_QUESTIONS = 5
export const QUIZ_MAX_QUESTIONS = 8

const nonBlank = (label: string) =>
  z.string().refine((value) => value.trim().length > 0, `${label}不能为空白`)
const maxChars = (limit: number, message: string) =>
  z.string().refine((value) => Array.from(value).length <= limit, message)
const requiredText = (label: string, limit: number, tooLong: string) =>
  nonBlank(label).and(maxChars(limit, tooLong))

export const quizQuestionSchema = z
  .object({
    id: z
      .string()
      .regex(/^[a-z][a-z0-9-]*$/, 'id 只能用小写字母、数字和短横线'),
    type: z.enum(QUIZ_TYPES, 'type 只能是 single（选择题）或 judge（判断题）'),
    stem: requiredText('题干', 80, '题干不能超过 80 字'),
    options: z
      .array(requiredText('选项', 40, '每个选项不能超过 40 字'))
      .min(2, '每题至少 2 个选项')
      .max(4, '每题最多 4 个选项'),
    answer: nonBlank('答案'),
    explanation: requiredText('解释', 120, '解释不能超过 120 字'),
    cardId: z
      .string()
      .regex(/^[a-z][a-z0-9-]*$/, 'cardId 只能用小写字母、数字和短横线'),
    useCurrentCase: z.boolean().optional(),
    draft: z.boolean({ error: 'draft 只能写 true 或 false' }),
  })
  .strict()
  .superRefine((question, context) => {
    if (!question.options.includes(question.answer)) {
      context.addIssue({
        code: 'custom',
        path: ['answer'],
        message: `答案“${question.answer}”必须和 options 里的某一项一字不差`,
      })
    }
    const uniqueOptions = new Set(question.options)
    if (uniqueOptions.size !== question.options.length) {
      context.addIssue({
        code: 'custom',
        path: ['options'],
        message: '同一题的选项不能重复',
      })
    }
    if (question.type === 'judge' && question.options.length !== 2) {
      context.addIssue({
        code: 'custom',
        path: ['options'],
        message: '判断题必须有 2 个选项（例如“正确”“错误”）',
      })
    }
  })

export const quizSchema = z
  .array(quizQuestionSchema)
  .min(QUIZ_MIN_QUESTIONS, `测验题不能少于 ${QUIZ_MIN_QUESTIONS} 道`)
  .max(QUIZ_MAX_QUESTIONS, `测验题不能多于 ${QUIZ_MAX_QUESTIONS} 道`)
  .superRefine((questions, context) => {
    const seen = new Set<string>()
    questions.forEach((question, index) => {
      if (seen.has(question.id)) {
        context.addIssue({
          code: 'custom',
          path: [index, 'id'],
          message: `题目 id“${question.id}”重复`,
        })
      }
      seen.add(question.id)
    })
  })

export type QuizQuestionData = z.infer<typeof quizQuestionSchema>
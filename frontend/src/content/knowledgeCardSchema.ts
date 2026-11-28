// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-24，R5A；修改：R5A-fix1 2026-11-24；修改：R7 2026-11-28
/**
 * 知识点卡片的内容契约。卡片正文由组员起草、老师审核，所有文字都放在
 * cards.json，组件只负责展示；check:content 与单元测试共用这里的规则。
 */
import { z } from 'zod'

export const KNOWLEDGE_CARD_KINDS = ['error', 'concept'] as const
export const KNOWLEDGE_CARD_ANCHORS = [
  '#steps',
  '#threshold',
  '#polygon',
  '#iou',
  '#errors',
] as const

export const REQUIRED_KNOWLEDGE_CARD_IDS = [
  'bbox',
  'class',
  'confidence',
  'false-positive',
  'missed',
  'occlusion',
  'unknown-class',
  'ground-point',
  'iou',
  'polygon',
] as const

export type KnowledgeCardKind = (typeof KNOWLEDGE_CARD_KINDS)[number]
export type KnowledgeCardAnchor = (typeof KNOWLEDGE_CARD_ANCHORS)[number]

const nonBlank = (label: string) =>
  z.string().refine((value) => value.trim().length > 0, `${label}不能为空白`)
const maxChars = (limit: number, message: string) =>
  z.string().refine((value) => Array.from(value).length <= limit, message)
const requiredText = (label: string, limit: number, tooLong: string) =>
  nonBlank(label).and(maxChars(limit, tooLong))

export const knowledgeCardSchema = z
  .object({
    id: z
      .string()
      .regex(/^[a-z][a-z0-9-]*$/, 'id 只能用小写字母、数字和短横线'),
    kind: z.enum(KNOWLEDGE_CARD_KINDS, 'kind 只能是 error 或 concept'),
    title: z.string().min(1, '标题不能为空').max(20, '标题不能超过 20 字'),
    oneLiner: requiredText('一句话结论', 30, '一句话结论不能超过 30 字'),
    detail: requiredText('原理说明', 120, '原理说明不能超过 120 字'),
    learnAnchor: z.enum(KNOWLEDGE_CARD_ANCHORS, '教学页锚点不合法'),
    draft: z.boolean({ error: 'draft 只能写 true 或 false' }),
  })
  .strict()

export const knowledgeCardsSchema = z
  .array(knowledgeCardSchema)
  .length(10, '知识点卡片必须正好 10 张')
  .superRefine((cards, context) => {
    const seen = new Set<string>()
    cards.forEach((card, index) => {
      if (seen.has(card.id)) {
        context.addIssue({
          code: 'custom',
          path: [index, 'id'],
          message: `卡片 id“${card.id}”重复`,
        })
      }
      seen.add(card.id)
    })
    for (const required of REQUIRED_KNOWLEDGE_CARD_IDS) {
      if (!seen.has(required)) {
        context.addIssue({
          code: 'custom',
          path: [],
          message: `缺少卡片“${required}”`,
        })
      }
    }
  })

export const CORRECTION_KINDS = ['box', 'missed', 'occupancy'] as const
export type CorrectionKind = (typeof CORRECTION_KINDS)[number]

export const CORRECTION_LABELS: Record<CorrectionKind, string> = {
  box: '框错了',
  missed: '漏框了',
  occupancy: '占用判断错了',
}

/** “我觉得 AI 错了”的三种选择分别展示哪些卡片，顺序即展示顺序。 */
export const CORRECTION_CARD_IDS: Record<CorrectionKind, readonly string[]> = {
  box: ['iou', 'false-positive', 'class'],
  missed: ['missed', 'unknown-class', 'confidence'],
  occupancy: ['ground-point', 'polygon'],
}

export type KnowledgeCardData = z.infer<typeof knowledgeCardSchema>
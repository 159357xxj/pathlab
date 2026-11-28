// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-26，R6B；修改：R7 2026-11-28
/**
 * 挑战二（先估计再看数值）的题目契约。
 * 框的坐标、说明文字和设计 IoU 都放在 iou_challenges.json，组件不写死题目。
 */
import { z } from 'zod'

const text = z.string().min(1, '不能为空')
const box = z.tuple([z.number(), z.number(), z.number(), z.number()])

export const iouChallengeItemSchema = z
  .object({
    id: z.string().regex(/^challenge-\d{2}$/, 'id 必须写成 challenge-01 这样的格式'),
    caption: text,
    boxA: box,
    boxB: box,
    designIou: z.number().min(0, '不能小于 0').max(1, '不能大于 1'),
  })
  .strict()

export const iouChallengesSchema = z
  .object({
    draft: z.boolean({ error: 'draft 只能写 true 或 false' }),
    note: text,
    items: z.array(iouChallengeItemSchema).length(4, '挑战二必须正好 4 组框'),
  })
  .strict()
  .superRefine((value, context) => {
    const seen = new Set<string>()
    value.items.forEach((item, index) => {
      if (seen.has(item.id)) {
        context.addIssue({
          code: 'custom',
          path: ['items', index, 'id'],
          message: `id“${item.id}”重复`,
        })
      }
      seen.add(item.id)
    })
  })

export type IouChallengeItem = z.infer<typeof iouChallengeItemSchema>
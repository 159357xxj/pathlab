// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R7-fix1
/**
 * iou_challenges.json 的内容检查（R7-05）。
 * 之前 check:content 完全没读这个文件，改动框坐标或写坏 JSON 都会“通过”。
 * 这里把 schema、画板边界和 designIou 与实际 IoU 的核对集中在纯函数里，
 * 供 scripts/check-content.ts 和单元测试共用；IoU 公式直接用 lib/geometry 的 iou()。
 */
import { iouChallengesSchema } from '../content/iouChallengeSchema.ts'
import { formatZodError } from '../content/validationMessages.ts'
import { iou } from './geometry.ts'

/**
 * 画板尺寸。与 lib/iouBoard.ts 的 IOU_BOARD_WIDTH / IOU_BOARD_HEIGHT 一致；
 * 两个文件不能互相 import（Node 直接运行 check:content 时不解析无扩展名导入），
 * 所以由单元测试核对两者相等。
 */
export const IOU_CHALLENGE_BOARD = { width: 640, height: 400 } as const

/** designIou 与实际计算值的允许误差。 */
export const IOU_DESIGN_TOLERANCE = 0.02

export function checkIouChallenges(value: unknown): string[] {
  const parsed = iouChallengesSchema.safeParse(value)
  if (!parsed.success) {
    return formatZodError('iou_challenges.json', parsed.error)
  }

  const errors: string[] = []
  parsed.data.items.forEach((item, index) => {
    const label = `iou_challenges.json 的 items[${index}]（${item.id}）`
    const boxes = [
      ['boxA', item.boxA],
      ['boxB', item.boxB],
    ] as const

    for (const [key, box] of boxes) {
      const [x1, y1, x2, y2] = box
      if (!(x2 > x1 && y2 > y1)) {
        errors.push(`${label} 的 ${key} 必须满足“右 > 左、下 > 上”，现在是 [${box.join(', ')}]`)
      }
      if (
        x1 < 0 ||
        y1 < 0 ||
        x2 > IOU_CHALLENGE_BOARD.width ||
        y2 > IOU_CHALLENGE_BOARD.height
      ) {
        errors.push(
          `${label} 的 ${key} 超出 ${IOU_CHALLENGE_BOARD.width}×${IOU_CHALLENGE_BOARD.height} 画板范围：[${box.join(', ')}]`,
        )
      }
    }

    const actual = iou(item.boxA, item.boxB)
    if (Math.abs(actual - item.designIou) > IOU_DESIGN_TOLERANCE) {
      errors.push(
        `${label} 的 designIou 写的是 ${item.designIou}，按 boxA、boxB 算出来是 ${actual.toFixed(4)}，相差超过 ${IOU_DESIGN_TOLERANCE}`,
      )
    }
  })

  return errors
}
// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-26，R6B
/** 读取并校验挑战二的四组框；页面里不写死题目数据。 */
import rawChallenges from './iou_challenges.json'
import { iouChallengesSchema } from './iouChallengeSchema'

export const iouChallenges = iouChallengesSchema.parse(rawChallenges)
export const iouChallengeItems = iouChallenges.items
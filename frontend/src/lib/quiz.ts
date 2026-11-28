// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R7
/**
 * 测验的纯逻辑：打乱顺序、判分、汇总需要复习的知识点。
 * 不读写页面状态，也不保存成绩；打乱用的随机数由调用方传入，方便单元测试固定结果。
 */
import type { QuizQuestionData } from '../content/quizSchema'

export type RandomSource = () => number

/** 一次测验中的一道题：题目本身 + 这一轮实际显示的选项顺序。 */
export interface QuizRunQuestion {
  question: QuizQuestionData
  options: string[]
}

export interface QuizReviewItem {
  cardId: string
  /** 这一张卡片被几道错题命中，用于总结页排序。 */
  count: number
}

export interface QuizSummary {
  correct: number
  total: number
  review: QuizReviewItem[]
}

/** 返回打乱后的副本，不改动传进来的数组。 */
export function shuffleCopy<T>(
  items: readonly T[],
  random: RandomSource = Math.random,
): T[] {
  const copy = [...items]
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const picked = Math.min(index, Math.floor(random() * (index + 1)))
    const current = copy[index]
    copy[index] = copy[picked]
    copy[picked] = current
  }
  return copy
}

/**
 * 生成新一轮测验：题目顺序打乱；选择题的选项也打乱；
 * 判断题的“正确／错误”保持原顺序，避免同一道题每次位置都变。
 * 答案存的是选项原文，打乱选项不会影响判分。
 */
export function buildQuizRun(
  questions: readonly QuizQuestionData[],
  random: RandomSource = Math.random,
): QuizRunQuestion[] {
  return shuffleCopy(questions, random).map((question) => ({
    question,
    options:
      question.type === 'judge'
        ? [...question.options]
        : shuffleCopy(question.options, random),
  }))
}

export function gradeAnswer(
  question: QuizQuestionData,
  selection: string | null,
): boolean {
  return selection !== null && selection === question.answer
}

/** 汇总答对题数与需要复习的知识点（按首次出现的顺序，卡片不重复）。 */
export function summarizeQuiz(
  run: readonly QuizRunQuestion[],
  selections: ReadonlyArray<string | null>,
): QuizSummary {
  const review: QuizReviewItem[] = []
  let correct = 0

  run.forEach((item, index) => {
    if (gradeAnswer(item.question, selections[index] ?? null)) {
      correct += 1
      return
    }
    const existing = review.find((entry) => entry.cardId === item.question.cardId)
    if (existing) {
      existing.count += 1
    } else {
      review.push({ cardId: item.question.cardId, count: 1 })
    }
  })

  return { correct, total: run.length, review }
}
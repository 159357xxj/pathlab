// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R7；修改：R7-fix1 2026-11-28
import { describe, expect, it } from 'vitest'

import rawQuiz from './quiz.json'
import { quizQuestions } from './quiz'
import {
  QUIZ_MAX_QUESTIONS,
  QUIZ_MIN_QUESTIONS,
  quizQuestionSchema,
  quizSchema,
  type QuizQuestionData,
} from './quizSchema'
import { getKnowledgeCard } from './knowledgeCards'

const questions: QuizQuestionData[] = quizSchema.parse(rawQuiz)

describe('测验题库内容', () => {
  it('题数在 5 到 8 道之间，id 不重复', () => {
    expect(questions.length).toBeGreaterThanOrEqual(QUIZ_MIN_QUESTIONS)
    expect(questions.length).toBeLessThanOrEqual(QUIZ_MAX_QUESTIONS)
    expect(new Set(questions.map((question) => question.id)).size).toBe(questions.length)
    expect(quizQuestions).toHaveLength(questions.length)
  })

  it('答案一定是选项之一，cardId 都能找到知识点卡片', () => {
    for (const question of questions) {
      expect(question.options).toContain(question.answer)
      expect(getKnowledgeCard(question.cardId)).toBeDefined()
      // draft 只是审核状态；定稿（false）同样要满足题数、字段和答案约束。
      expect(typeof question.draft).toBe('boolean')
    }
  })

  it('选择题和判断题混合，至少一道题结合当前案例', () => {
    expect(questions.some((question) => question.type === 'single')).toBe(true)
    expect(questions.some((question) => question.type === 'judge')).toBe(true)
    expect(questions.some((question) => question.useCurrentCase === true)).toBe(true)
  })

  it('判断题正好两个选项，选择题 3 到 4 个选项', () => {
    for (const question of questions) {
      if (question.type === 'judge') {
        expect(question.options).toHaveLength(2)
      } else {
        expect(question.options.length).toBeGreaterThanOrEqual(3)
        expect(question.options.length).toBeLessThanOrEqual(4)
      }
    }
  })

  it('answer 不在选项里、cardId 不合法、题数不足都会被拒绝', () => {
    const base = questions[0]
    expect(quizQuestionSchema.safeParse(base).success).toBe(true)

    const badAnswer = quizQuestionSchema.safeParse({ ...base, answer: '不在选项里的答案' })
    expect(badAnswer.success).toBe(false)
    if (!badAnswer.success) {
      expect(badAnswer.error.issues.some((issue) => issue.path.includes('answer'))).toBe(true)
    }

    expect(quizQuestionSchema.safeParse({ ...base, cardId: '不存在 的卡片' }).success).toBe(
      false,
    )
    // 审核通过后组员会把 draft 改成 false，schema 必须接受，否则他们改不动。
    expect(quizQuestionSchema.safeParse({ ...base, draft: false }).success).toBe(true)
    expect(quizSchema.safeParse(questions.slice(0, QUIZ_MIN_QUESTIONS - 1)).success).toBe(false)
    const tooMany = Array.from({ length: QUIZ_MAX_QUESTIONS + 1 }, (_, index) => ({
      ...base,
      id: `q-extra-${index}`,
    }))
    expect(quizSchema.safeParse(tooMany).success).toBe(false)
  })
})
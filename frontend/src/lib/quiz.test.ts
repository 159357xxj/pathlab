// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R7
import { describe, expect, it } from 'vitest'

import type { QuizQuestionData } from '../content/quizSchema'
import { buildQuizRun, gradeAnswer, shuffleCopy, summarizeQuiz } from './quiz'

function makeQuestion(overrides: Partial<QuizQuestionData> & { id: string }): QuizQuestionData {
  return {
    type: 'single',
    stem: '题干',
    options: ['甲', '乙', '丙', '丁'],
    answer: '乙',
    explanation: '解释',
    cardId: 'bbox',
    draft: true,
    ...overrides,
  }
}

const QUESTIONS: QuizQuestionData[] = [
  makeQuestion({ id: 'q-one', cardId: 'bbox' }),
  makeQuestion({ id: 'q-two', cardId: 'iou', answer: '丙' }),
  makeQuestion({
    id: 'q-three',
    type: 'judge',
    options: ['正确', '错误'],
    answer: '错误',
    cardId: 'iou',
  }),
  makeQuestion({ id: 'q-four', cardId: 'confidence' }),
  makeQuestion({ id: 'q-five', cardId: 'bbox', answer: '丁' }),
]

/** 固定随机序列，让打乱结果可预测；序列用完后循环。 */
function seededRandom(values: number[]) {
  let index = 0
  return () => {
    const value = values[index % values.length]
    index += 1
    return value
  }
}

describe('shuffleCopy', () => {
  it('不改原数组，且元素一个不少', () => {
    const source = [1, 2, 3, 4, 5]
    const result = shuffleCopy(source, seededRandom([0.1, 0.9, 0.5]))
    expect(source).toEqual([1, 2, 3, 4, 5])
    expect([...result].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5])
  })

  it('随机数取到 1 时也不会越界', () => {
    const result = shuffleCopy(['a', 'b', 'c'], () => 1)
    expect(result.sort()).toEqual(['a', 'b', 'c'])
  })
})

describe('buildQuizRun', () => {
  it('题目顺序被重排，但每道题都还在', () => {
    const run = buildQuizRun(QUESTIONS, seededRandom([0.7, 0.2, 0.9, 0.4, 0.6]))
    expect(run).toHaveLength(QUESTIONS.length)
    expect(run.map((item) => item.question.id).sort()).toEqual(
      QUESTIONS.map((question) => question.id).sort(),
    )
  })

  it('打乱选项后，答案原文仍是显示中的选项之一，判分依旧正确', () => {
    for (const random of [0, 0.25, 0.5, 0.75, 0.99]) {
      const run = buildQuizRun(QUESTIONS, () => random)
      for (const item of run) {
        expect(item.options).toContain(item.question.answer)
        expect(gradeAnswer(item.question, item.question.answer)).toBe(true)
      }
    }
  })

  it('判断题的选项顺序保持不变', () => {
    const run = buildQuizRun(QUESTIONS, seededRandom([0.9, 0.1, 0.4]))
    const judge = run.find((item) => item.question.type === 'judge')
    expect(judge?.options).toEqual(['正确', '错误'])
  })

  it('两次生成的顺序通常不同（随机序列不同）', () => {
    const first = buildQuizRun(QUESTIONS, seededRandom([0.1, 0.2, 0.3, 0.4, 0.5]))
    const second = buildQuizRun(QUESTIONS, seededRandom([0.9, 0.8, 0.7, 0.6, 0.5]))
    expect(first.map((item) => item.question.id)).not.toEqual(
      second.map((item) => item.question.id),
    )
  })
})

describe('gradeAnswer', () => {
  it('和标准答案比较，未作答算错', () => {
    const question = QUESTIONS[0]
    expect(gradeAnswer(question, question.answer)).toBe(true)
    expect(gradeAnswer(question, '甲')).toBe(false)
    expect(gradeAnswer(question, null)).toBe(false)
  })
})

describe('summarizeQuiz', () => {
  it('统计答对题数，并按首次出现顺序汇总要复习的知识点', () => {
    const run = buildQuizRun(QUESTIONS, () => 0.5)
    const selections = run.map((item) => {
      // 前两道故意答错，其余答对。
      const index = run.indexOf(item)
      return index < 2 ? '__故意答错__' : item.question.answer
    })
    const summary = summarizeQuiz(run, selections)
    expect(summary.total).toBe(5)
    expect(summary.correct).toBe(3)
    const wrongCards = run.slice(0, 2).map((item) => item.question.cardId)
    expect(summary.review.map((item) => item.cardId)).toEqual([...new Set(wrongCards)])
  })

  it('同一张卡片被多道题命中时只列一次并计数', () => {
    const run = buildQuizRun(QUESTIONS, () => 0.5)
    const summary = summarizeQuiz(
      run,
      run.map(() => '__全错__'),
    )
    expect(summary.correct).toBe(0)
    for (const item of summary.review) {
      const expected = run.filter(
        (runItem) => runItem.question.cardId === item.cardId,
      ).length
      expect(item.count).toBe(expected)
    }
    expect(summary.review.reduce((sum, item) => sum + item.count, 0)).toBe(5)
  })

  it('全部答对时没有需要复习的知识点', () => {
    const run = buildQuizRun(QUESTIONS, () => 0.5)
    const summary = summarizeQuiz(
      run,
      run.map((item) => item.question.answer),
    )
    expect(summary.correct).toBe(5)
    expect(summary.review).toEqual([])
  })
})
// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R7
/** 读取并校验测验题库；页面里不要写死题干和选项。 */
import rawQuiz from './quiz.json'
import { quizSchema, type QuizQuestionData } from './quizSchema'

export const quizQuestions: QuizQuestionData[] = quizSchema.parse(rawQuiz)
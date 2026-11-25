// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-25，R5B；修改：R5B-fix1 2026-11-25
/**
 * “先猜后看”练习的出题与反馈纯函数。
 * 所有题目都在浏览器里根据预设示例和 compare.ts 的比对结果生成，不请求后端，
 * 也不保存成绩。题目顺序：先按 AI 框从左到右出框题和占用题，最后补完全漏检的目标。
 */
import { DEFAULT_DISPLAY_THRESHOLD } from '../config/detection'
import {
  feedbackNote,
  feedbackTemplate,
  feedbackTitle,
  renderFeedback,
} from '../content/feedbackTemplates'
import type {
  BoxFeedbackAnswer,
  FeedbackBranch,
} from '../content/feedbackTemplateSchema'
import type {
  DetectionTargetData,
  GroundTruth,
  Occupies,
  Sample,
} from '../content/schema'
import { compareSample, OCCUPIES_LABELS, type AiJudgement } from './compare'
import type { Box } from './geometry'

export const PRACTICE_THRESHOLD = DEFAULT_DISPLAY_THRESHOLD

export const BOX_OPTIONS: ReadonlyArray<{ value: AiJudgement; label: string }> = [
  { value: 'right', label: '画得对' },
  { value: 'offset', label: '框的位置偏了' },
  { value: 'wrong_class', label: '类别认错了' },
  { value: 'false_positive', label: '这里根本没有障碍物' },
]

export const OCCUPANCY_OPTIONS: ReadonlyArray<{ value: Occupies; label: string }> = [
  { value: 'yes', label: '占用' },
  { value: 'no', label: '不占用' },
  { value: 'unsure', label: '说不准，需要人工看' },
]

export const PRACTICE_QUESTION_TEXT = {
  box: '你觉得这个框画得对吗？',
  occupancy: '这个障碍物算不算占用盲道？',
} as const

export const BOX_LABELS: Record<AiJudgement, string> = {
  right: '画得对',
  offset: '框的位置偏了',
  wrong_class: '类别认错了',
  false_positive: '这里根本没有障碍物',
}

export type PracticeChoice = AiJudgement | Occupies
export type AiResultAnswer = AiJudgement | Occupies | 'undetermined' | 'missed'

interface PracticeQuestionBase {
  id: string
  targetLabel: string
  standardLabel: string
  detectionId: string | null
  groundTruthId: string | null
  aiBox: Box | null
  standardBox: Box | null
  aiCorrect: boolean
  iou: number
  isMissed: boolean
  /** 只放 AI 判错相关的卡片；学生答错时再由反馈函数补上对应概念卡片。 */
  cards: string[]
  reason: string
}

export interface BoxPracticeQuestion extends PracticeQuestionBase {
  kind: 'box'
  aiAnswer: AiJudgement
  standardAnswer: AiJudgement
}

export interface OccupancyPracticeQuestion extends PracticeQuestionBase {
  kind: 'occupancy'
  aiAnswer: Occupies | 'undetermined' | 'missed'
  standardAnswer: Occupies
}

export type PracticeQuestion = BoxPracticeQuestion | OccupancyPracticeQuestion

export interface PracticeFeedback {
  branch: FeedbackBranch
  title: string
  body: string
  note: string | null
  tone: 'success' | 'error'
  studentCorrect: boolean
  aiCorrect: boolean
  cards: string[]
  autoOpenCard: boolean
  showCardButton: boolean
}

export interface PracticeAnswerRecord {
  questionId: string
  choice: PracticeChoice
  studentCorrect: boolean
  aiCorrect: boolean
  cards: string[]
}

const CARD_DISPLAY_ORDER = [
  'unknown-class',
  'false-positive',
  'missed',
  'class',
  'iou',
  'ground-point',
  'polygon',
  'occlusion',
  'confidence',
  'bbox',
] as const

function unique<T>(items: readonly T[]): T[] {
  return [...new Set(items)]
}

function orderCards(ids: readonly string[]): string[] {
  return unique(ids).sort((first, second) => {
    const firstIndex = CARD_DISPLAY_ORDER.indexOf(
      first as (typeof CARD_DISPLAY_ORDER)[number],
    )
    const secondIndex = CARD_DISPLAY_ORDER.indexOf(
      second as (typeof CARD_DISPLAY_ORDER)[number],
    )
    return (
      (firstIndex < 0 ? 999 : firstIndex) -
      (secondIndex < 0 ? 999 : secondIndex)
    )
  })
}

function leftEdge(box: readonly number[]): number {
  return Math.min(box[0], box[2])
}

function aiOccupies(
  status: DetectionTargetData['status'],
): Occupies | 'undetermined' {
  if (status === 'suspected') {
    return 'yes'
  }
  if (status === 'review') {
    return 'unsure'
  }
  if (status === 'clear') {
    return 'no'
  }
  return 'undetermined'
}

/** 占用题先解释占用，框题先解释框；漏检题仍让 unknown-class/missed 排在前面。 */
function orderFeedbackCards(
  question: PracticeQuestion,
  ids: readonly string[],
): string[] {
  const ordered = orderCards(ids)
  if (question.isMissed || question.kind !== 'occupancy') {
    return ordered
  }
  const occupancyCards = ['ground-point', 'polygon']
  return [
    ...ordered.filter((id) => occupancyCards.includes(id)),
    ...ordered.filter((id) => !occupancyCards.includes(id)),
  ]
}

function cardsForWrongChoice(
  question: PracticeQuestion,
  choice: PracticeChoice,
): string[] {
  if (question.kind === 'occupancy') {
    return ['ground-point', 'polygon']
  }
  if (choice === 'offset') {
    return ['iou']
  }
  if (choice === 'wrong_class') {
    return ['class']
  }
  if (choice === 'false_positive') {
    return ['false-positive']
  }
  return ['iou', 'bbox']
}

function feedbackBranch(
  studentCorrect: boolean,
  aiCorrect: boolean,
): FeedbackBranch {
  if (studentCorrect) {
    return aiCorrect ? 'studentRightAiRight' : 'studentRightAiWrong'
  }
  return aiCorrect ? 'studentWrongAiRight' : 'studentWrongAiWrong'
}

function sampleFeedbackText(
  sample: Sample,
  question: PracticeQuestion,
  studentCorrect: boolean,
): string | null {
  if (!sample.feedback) {
    return null
  }
  const keys = [question.groundTruthId, question.detectionId].filter(
    (key): key is string => Boolean(key),
  )
  for (const key of unique(keys)) {
    const entry = sample.feedback[key]
    if (!entry) {
      continue
    }
    const text = entry[question.kind][studentCorrect ? 'right' : 'wrong'].trim()
    if (text.length > 0) {
      return text
    }
  }
  return null
}

export function isBoxAnswer(value: string): value is AiJudgement {
  return BOX_OPTIONS.some((option) => option.value === value)
}

export function isOccupancyAnswer(value: string): value is Occupies {
  return OCCUPANCY_OPTIONS.some((option) => option.value === value)
}

export function questionsForSample(
  sample: Sample,
  threshold: number = PRACTICE_THRESHOLD,
): PracticeQuestion[] {
  const comparison = compareSample(sample, sample.detections, threshold)
  const questions: PracticeQuestion[] = []

  const detections = comparison.detections
    .slice()
    .sort((first, second) => {
      const difference =
        leftEdge(first.detection.box) - leftEdge(second.detection.box)
      if (difference !== 0) {
        return difference
      }
      return first.detection.id.localeCompare(second.detection.id)
    })

  for (const item of detections) {
    const detection = item.detection
    const matchedGroundTruth: GroundTruth | null = item.matchedGt
    const base = {
      targetLabel: detection.label_zh,
      standardLabel: matchedGroundTruth?.label_zh ?? detection.label_zh,
      detectionId: detection.id,
      groundTruthId: matchedGroundTruth?.id ?? null,
      aiBox: detection.box,
      aiCorrect: item.judgement === 'right',
      iou: item.iou,
      isMissed: false,
      cards: item.cards.slice(),
      reason: matchedGroundTruth?.note ?? detection.reason,
    }

    questions.push({
      ...base,
      id: `box-${detection.id}`,
      kind: 'box',
      aiAnswer: 'right',
      standardAnswer: item.judgement,
      standardBox: matchedGroundTruth?.box ?? null,
    })

    // 第一题的正确答案是“这里根本没有障碍物”时，不再追问占用。
    if (item.judgement !== 'false_positive' && matchedGroundTruth) {
      const aiAnswer = aiOccupies(detection.status)
      questions.push({
        ...base,
        id: `occupancy-${detection.id}`,
        kind: 'occupancy',
        aiAnswer,
        standardAnswer: matchedGroundTruth.occupies,
        aiCorrect: aiAnswer === matchedGroundTruth.occupies,
        standardBox: matchedGroundTruth.box,
      })
    }
  }

  // 完全漏检：没有任何 AI 框以 matchedGt 身份出过题。框偏了的目标已经在
  // 上面的偏移题里出现过，这里不重复。
  const missed = comparison.groundTruth
    .filter((item) => item.missed && !item.hasOverlapCandidate)
    .slice()
    .sort((first, second) => {
      const difference =
        leftEdge(first.groundTruth.box) - leftEdge(second.groundTruth.box)
      if (difference !== 0) {
        return difference
      }
      return first.groundTruth.id.localeCompare(second.groundTruth.id)
    })

  for (const item of missed) {
    const groundTruth = item.groundTruth
    questions.push({
      id: `missed-${groundTruth.id}`,
      kind: 'occupancy',
      targetLabel: groundTruth.label_zh,
      standardLabel: groundTruth.label_zh,
      detectionId: null,
      groundTruthId: groundTruth.id,
      aiBox: null,
      standardBox: groundTruth.box,
      aiAnswer: 'missed',
      standardAnswer: groundTruth.occupies,
      aiCorrect: false,
      iou: 0,
      isMissed: true,
      cards: item.cards.slice(),
      reason: groundTruth.note,
    })
  }

  return questions
}

export function isChoiceCorrect(
  question: PracticeQuestion,
  choice: PracticeChoice,
): boolean {
  return question.standardAnswer === choice
}

export function answerLabel(
  question: PracticeQuestion,
  answer: PracticeChoice | AiResultAnswer,
): string {
  if (question.kind === 'box') {
    return answer in BOX_LABELS ? BOX_LABELS[answer as AiJudgement] : String(answer)
  }
  if (answer === 'missed') {
    return '漏检（没有框）'
  }
  if (answer === 'undetermined') {
    return '未判定'
  }
  return OCCUPIES_LABELS[answer as Occupies] ?? String(answer)
}

export function buildPracticeFeedback(
  question: PracticeQuestion,
  choice: PracticeChoice,
  sample: Sample,
): PracticeFeedback {
  const studentCorrect = isChoiceCorrect(question, choice)
  const aiCorrect = question.aiCorrect
  const branch = feedbackBranch(studentCorrect, aiCorrect)
  const values = {
    label: question.standardLabel,
    reason: question.reason.trim() || feedbackNote('noReason'),
    iou: question.iou.toFixed(2),
  }
  const override = sampleFeedbackText(sample, question, studentCorrect)
  const template = feedbackTemplate(
    question.kind,
    question.standardAnswer as BoxFeedbackAnswer | Occupies,
    studentCorrect,
  )
  const rendered = renderFeedback(override ?? template, values).trim()
  const mistakeCards = studentCorrect
    ? []
    : cardsForWrongChoice(question, choice)
  // AI 答错时先给解释 AI 的卡片；只有学生答错时，先给解释这道题的卡片，
  // 不把同一目标在上一题里的旧错误卡片（例如偏移题的 IoU）排到前面。
  const cards = studentCorrect
    ? orderFeedbackCards(question, question.cards)
    : aiCorrect
      ? orderFeedbackCards(question, mistakeCards)
      : orderFeedbackCards(question, [...question.cards, ...mistakeCards])
  const note = question.isMissed
    ? feedbackNote('missed')
    : !studentCorrect && !aiCorrect
      ? feedbackNote('aiAlsoWrong')
      : null

  return {
    branch,
    title: feedbackTitle(branch),
    body: rendered.length > 0 ? rendered : '对照画布上的标准框和盲道区域，再看一眼判断依据。',
    note,
    tone: studentCorrect ? 'success' : 'error',
    studentCorrect,
    aiCorrect,
    cards,
    autoOpenCard: !aiCorrect && cards.length > 0,
    showCardButton: !studentCorrect && aiCorrect && cards.length > 0,
  }
}

/** 总结页的“本图涉及的知识点”：只收 AI 判错或学生答错时真正出现的卡片。 */
export function summaryCardIds(
  answers: readonly PracticeAnswerRecord[],
): string[] {
  return orderCards(answers.flatMap((answer) => answer.cards))
}
// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-25，R5B；修改：R5B-fix1 2026-11-25
/** 读取并校验反馈语模板；页面里不要写死反馈正文。 */
import rawTemplates from './feedback_templates.json'
import {
  feedbackTemplatesSchema,
  type BoxFeedbackAnswer,
  type FeedbackBranch,
  type FeedbackKind,
  type FeedbackNoteKey,
  type OccupancyFeedbackAnswer,
  type SummaryFeedbackKey,
} from './feedbackTemplateSchema'

export const feedbackTemplates = feedbackTemplatesSchema.parse(rawTemplates)

export function feedbackTitle(branch: FeedbackBranch): string {
  return feedbackTemplates.titles[branch]
}

export function feedbackNote(key: FeedbackNoteKey): string {
  return feedbackTemplates.notes[key]
}

/** 总结页只选择分支，正文从 content/feedback_templates.json 读取。 */
export function summaryFeedbackKey(
  score: number,
  total: number,
): SummaryFeedbackKey {
  if (total > 0 && score === total) {
    return 'allCorrect'
  }
  if (total > 0 && score >= Math.ceil(total / 2)) {
    return 'mostCorrect'
  }
  return 'needReview'
}

export function summaryFeedback(key: SummaryFeedbackKey): string {
  return feedbackTemplates.summary[key]
}

/**
 * 按“题目类型 × 正确答案 × 学生对错”取模板。
 * 正确答案在 schema 里是固定键，运行时再进行一次兜底，避免内容被手改后白屏。
 */
export function feedbackTemplate(
  kind: FeedbackKind,
  answer: BoxFeedbackAnswer | OccupancyFeedbackAnswer,
  studentCorrect: boolean,
): string {
  const group: Record<string, { studentRight: string; studentWrong: string }> =
    kind === 'box' ? feedbackTemplates.box : feedbackTemplates.occupancy
  const pair = group[answer]
  if (!pair) {
    return ''
  }
  return studentCorrect ? pair.studentRight : pair.studentWrong
}

/** 把 {label}、{reason}、{iou} 换成实际文字；不认识的占位符原样保留，便于内容校验发现。 */
export function renderFeedback(
  template: string,
  values: Readonly<Record<string, string | number>>,
): string {
  return template.replace(/\{(\w+)\}/g, (placeholder, key: string) => {
    const value = values[key]
    return value === undefined ? placeholder : String(value)
  })
}
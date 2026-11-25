// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-25，R5B
/** 读取并校验反馈语模板；页面里不要写死反馈正文。 */
import rawTemplates from './feedback_templates.json'
import {
  feedbackTemplatesSchema,
  type BoxFeedbackAnswer,
  type FeedbackBranch,
  type FeedbackKind,
  type FeedbackNoteKey,
  type OccupancyFeedbackAnswer,
} from './feedbackTemplateSchema'

export const feedbackTemplates = feedbackTemplatesSchema.parse(rawTemplates)

export function feedbackTitle(branch: FeedbackBranch): string {
  return feedbackTemplates.titles[branch]
}

export function feedbackNote(key: FeedbackNoteKey): string {
  return feedbackTemplates.notes[key]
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
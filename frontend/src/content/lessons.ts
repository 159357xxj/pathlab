// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-26，R6A
/** 读取并校验教学页文案；页面里不写死讲解正文。 */
import rawLessons from './lessons.json'
import { lessonContentSchema } from './lessonSchema'

export const lessons = lessonContentSchema.parse(rawLessons)

/** 只替换文案里的简单占位符；缺值时保留原文，方便内容校验发现问题。 */
export function fillLessonText(
  template: string,
  values: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  )
}
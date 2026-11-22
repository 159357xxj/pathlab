// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-22，R4A-fix1
import { z } from 'zod'

import rawContent from './sampleErrorMessages.json'
import type { SampleIssueKind } from './sampleIssues'

const messageSchema = z.object({
  draft: z.boolean(),
  labels: z.object({
    false_positive: z.string().min(1),
    missed: z.string().min(1),
    unknown_class: z.string().min(1),
    not_displayed: z.string().min(1),
    offset: z.string().min(1),
    wrong_class: z.string().min(1),
    occupancy: z.string().min(1),
  }),
  templates: z.object({
    false_positive: z.string().min(1),
    missed: z.string().min(1),
    unknown_class: z.string().min(1),
    not_displayed: z.string().min(1),
    offset: z.string().min(1),
    wrong_class: z.string().min(1),
    occupancy: z.string().min(1),
  }),
})

const content = messageSchema.parse(rawContent)

export function sampleIssueLabel(issue: SampleIssueKind): string {
  return content.labels[issue]
}

export function renderSampleIssue(
  issue: SampleIssueKind,
  values: Readonly<Record<string, string | number>>,
): string {
  return content.templates[issue].replace(/\{\{(\w+)\}\}/g, (placeholder, key: string) => {
    const value = values[key]
    return value === undefined ? placeholder : String(value)
  })
}
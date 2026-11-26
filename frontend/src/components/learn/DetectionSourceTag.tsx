// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-26，R6A-fix1
import { lessons } from '../../content/lessons'
import type { DetectionSourceKind } from '../../lib/detectionSource'
import { DemoTag } from '../ui'
import { OutputTag } from './OutputTag'

const DEFAULT_LABELS: Record<DetectionSourceKind, string> = {
  placeholder: lessons.sourceLabels.placeholderTag,
  uploaded: lessons.sourceLabels.uploadedTag,
  stored: lessons.sourceLabels.storedTag,
}

/** 就近标明检测框/置信度的真实来源；占位数据显示为教学示意。 */
export function DetectionSourceTag({
  kind,
  text,
  className,
}: {
  kind: DetectionSourceKind
  text?: string
  className?: string
}) {
  const label = text ?? DEFAULT_LABELS[kind]
  return (
    <span
      data-testid="detection-source-tag"
      data-source={kind}
      className={className}
    >
      {kind === 'placeholder' ? <DemoTag text={label} /> : <OutputTag text={label} />}
    </span>
  )
}
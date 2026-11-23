// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-23，R4B；修改：R4B-fix1 2026-11-23
import {
  BoxSelect,
  CircleCheck,
  CircleHelp,
  CircleX,
  Database,
  Info,
  ScanSearch,
  TriangleAlert,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

import { CONF_FLOOR, IOU_MATCH_THRESHOLD } from '../../config/detection'
import { OCCUPIES_LABELS } from '../../lib/compare'
import type { AuthorPreview } from '../../lib/authorSample'
import { customCategoryInfo } from '../../lib/authorSample'
import {
  AI_JUDGEMENT_BADGES,
  groundTruthBadgeMeta,
  type PreviewBadgeIcon,
  type PreviewBadgeMeta,
} from '../../lib/authorPreviewStatus'
import { cn } from '../../lib/cn'

interface AuthorPreviewPanelProps {
  preview: AuthorPreview
  hasPolygons: boolean
  detectionRan: boolean
  selectedGroundTruthId: string | null
  onSelectGroundTruth: (id: string) => void
}

const BADGE_ICONS: Record<PreviewBadgeIcon, LucideIcon> = {
  check: CircleCheck,
  x: CircleX,
  alert: TriangleAlert,
}

const BADGE_STYLES = {
  ok: 'bg-clear-soft text-clear-ink',
  error: 'bg-suspected-soft text-suspected-ink',
  warn: 'bg-review-soft text-review-ink',
} as const

function StatusBadge({
  meta,
  testId,
}: {
  meta: PreviewBadgeMeta
  testId?: string
}) {
  const Icon = BADGE_ICONS[meta.icon]
  return (
    <span
      data-testid={testId}
      className={cn(
        'ml-auto inline-flex items-center gap-1 rounded-pill px-2 py-0.5 text-sm font-medium',
        BADGE_STYLES[meta.tone],
      )}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      {meta.label}
    </span>
  )
}

function Counter({
  label,
  value,
  tone,
  icon: Icon,
}: {
  label: string
  value: number
  tone: 'error' | 'warn' | 'neutral' | 'ok'
  icon: LucideIcon
}) {
  const styles = {
    error: 'border-suspected/25 bg-suspected-soft text-suspected-ink',
    warn: 'border-review/25 bg-review-soft text-review-ink',
    neutral: 'border-line bg-panel text-secondary',
    ok: 'border-clear/25 bg-clear-soft text-clear-ink',
  }
  return (
    <div className={cn('rounded-control border px-2.5 py-2', styles[tone])}>
      <p className="text-lg font-bold tabular-nums">{value}</p>
      <p className="flex items-center gap-1 text-sm">
        <Icon className="size-3.5 shrink-0" aria-hidden="true" />
        {label}
      </p>
    </div>
  )
}

/**
 * 组员在 /author 里的实时答案检查器。
 * 这里展示全部 AI 结果，不使用检测页滑块，避免低置信度误检被提前藏起来。
 */
export function AuthorPreviewPanel({
  preview,
  hasPolygons,
  detectionRan,
  selectedGroundTruthId,
  onSelectGroundTruth,
}: AuthorPreviewPanelProps) {
  const { comparison, summary } = preview
  const emptyAi = preview.liveDetections.length === 0
  const emptyGroundTruth = comparison.groundTruth.length === 0
  const knowledgeEmpty =
    !detectionRan
      ? {
          kind: 'detect',
          text: '先运行检测，形成 AI 结果，再判断这张图能讲什么。',
        }
      : !hasPolygons
        ? {
            kind: 'polygon',
            text: '先画盲道，完成占用判断，再判断这张图能讲什么。',
          }
        : summary.groundTruthCount === 0
          ? {
              kind: 'ground-truth',
              text: '先采纳或手画标准框，完成标准答案，再判断可讲的知识点。',
            }
          : summary.aiCount === 0
            ? {
                kind: 'no-ai',
                text: '这次没有 AI 结果，暂时无法比较；可以换一张照片，或先完成能人工核对的标准答案。',
              }
            : {
                kind: 'matched',
                text: 'AI 结果和标准答案已经对上，没有发现错误，可以讲“正确检测”；请再确认标准答案是否完整。',
              }

  return (
    <div
      className="space-y-4"
      data-testid="author-preview"
      data-ai-count={summary.aiCount}
      data-gt-count={summary.groundTruthCount}
      data-false-positive={summary.falsePositive}
      data-missed={summary.missed}
      data-offset={summary.offset}
      data-wrong-class={summary.wrongClass}
      data-occupancy-mismatch={summary.occupancyMismatch}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-primary">实时比对预览</h2>
          <p className="mt-1 text-sm leading-relaxed text-secondary">
            拿标准答案和全部 AI 结果比较，看看这张图能讲哪些知识点。
          </p>
        </div>
        <ScanSearch className="mt-1 size-5 shrink-0 text-brand-ink" aria-hidden="true" />
      </div>

      {!hasPolygons ? (
        <p
          role="status"
          className="rounded-control border border-review/30 bg-review-soft px-3 py-2 text-sm leading-relaxed text-review-ink"
          data-testid="author-preview-no-polygon"
        >
          还没有画盲道：AI 目标的占用状态会是“未判定”，预览里的占用比较不完整。
        </p>
      ) : null}

      <div className="grid grid-cols-3 gap-2">
        <Counter
          label="AI 框"
          value={summary.aiCount}
          tone="neutral"
          icon={ScanSearch}
        />
        <Counter
          label="标准框"
          value={summary.groundTruthCount}
          tone="neutral"
          icon={BoxSelect}
        />
        <Counter label="误检" value={summary.falsePositive} tone="error" icon={CircleX} />
        <Counter label="漏检" value={summary.missed} tone="error" icon={CircleX} />
        <Counter label="位置偏了" value={summary.offset} tone="warn" icon={TriangleAlert} />
        <Counter
          label="占用不一致"
          value={summary.occupancyMismatch}
          tone="warn"
          icon={TriangleAlert}
        />
      </div>

      <div className="rounded-control border border-line bg-panel/60 p-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-primary">
          <Database className="size-4 text-info" aria-hidden="true" />
          AI 结果
          <span className="font-normal text-muted">
            {detectionRan ? '全部结果显示' : '尚未运行检测'}
          </span>
        </h3>
        {!detectionRan ? (
          <p className="mt-2 text-sm text-secondary">
            选择照片后点“运行检测”，AI 结果会出现在这里。
          </p>
        ) : emptyAi ? (
          <p className="mt-2 text-sm text-secondary">
            这次没有检测到网站展示的 12 类物体。可以在右侧标准答案里手动补框。
          </p>
        ) : (
          <ul className="mt-2 space-y-2" data-testid="author-preview-ai-list">
            {comparison.detections.map((item) => {
              const occupancy = item.occupancy
              return (
                <li
                  key={item.detection.id}
                  data-testid={`author-preview-ai-${item.detection.id}`}
                  className="rounded-control border border-line bg-surface px-3 py-2"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-primary">
                      {item.detection.label_zh}
                    </span>
                    <span className="text-sm text-muted">
                      {Math.round(item.detection.confidence * 100)}%
                    </span>
                    <StatusBadge
                      meta={AI_JUDGEMENT_BADGES[item.judgement]}
                      testId={`author-preview-ai-${item.detection.id}-judgement`}
                    />
                  </div>
                  <p className="mt-1 text-sm text-secondary">
                    {item.judgement === 'right'
                      ? '和标准框对上了。'
                      : item.judgement === 'offset'
                        ? `和标准框的 IoU 是 ${item.iou.toFixed(2)}，低于 ${IOU_MATCH_THRESHOLD}。`
                        : item.judgement === 'wrong_class'
                          ? `位置对上了，但标准答案写的是“${item.matchedGt?.label_zh ?? ''}”。`
                          : '没有任何标准框和它对应。'}
                  </p>
                  {occupancy && !occupancy.matches ? (
                    <p
                      className="mt-1 flex items-start gap-1 text-sm text-suspected-ink"
                      data-testid={`author-preview-ai-${item.detection.id}-occupancy`}
                    >
                      <TriangleAlert
                        className="mt-1 size-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        占用判断不一致：AI 判为“
                        {OCCUPIES_LABELS[occupancy.ai]}”，标准答案是“
                        {OCCUPIES_LABELS[occupancy.expected]}”。
                      </span>
                    </p>
                  ) : null}
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <div className="rounded-control border border-line bg-panel/60 p-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-primary">
          <CircleCheck className="size-4 text-clear" aria-hidden="true" />
          标准答案
          <span className="font-normal text-muted">点击可选中调整</span>
        </h3>
        {emptyGroundTruth ? (
          <p className="mt-2 text-sm text-secondary">
            还没有标准框。可以采纳 AI 框，或在画布空白处按住拖动新画一个。
          </p>
        ) : (
          <ul className="mt-2 space-y-2" data-testid="author-preview-gt-list">
            {comparison.groundTruth.map((item) => {
              const missed = item.issues.includes('missed')
              const offset =
                !missed && item.hasOverlapCandidate && !item.detected
              const status = groundTruthBadgeMeta(missed, offset)
              const categoryInfo = customCategoryInfo(item.groundTruth)
              return (
                <li key={item.groundTruth.id}>
                  <button
                    type="button"
                    onClick={() => onSelectGroundTruth(item.groundTruth.id)}
                    data-testid={`author-preview-gt-${item.groundTruth.id}`}
                    className={cn(
                      'w-full rounded-control border bg-surface px-3 py-2 text-left transition-colors hover:bg-surface-hover',
                      selectedGroundTruthId === item.groundTruth.id
                        ? 'border-brand'
                        : 'border-line',
                    )}
                  >
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-primary">
                        {item.groundTruth.label_zh}
                      </span>
                      <StatusBadge
                        meta={status}
                        testId={`author-preview-gt-${item.groundTruth.id}-status`}
                      />
                    </span>
                    {categoryInfo.kind === 'unconfirmed' && item.unknownClass ? (
                      <span
                        className="mt-1 flex items-start gap-1 text-sm text-secondary"
                        data-testid={`author-preview-gt-${item.groundTruth.id}-category`}
                      >
                        <CircleHelp
                          className="mt-1 size-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        {categoryInfo.description}
                      </span>
                    ) : null}
                    {categoryInfo.kind === 'custom-unknown' && item.unknownClass ? (
                      <span
                        className="mt-1 flex items-start gap-1 text-sm text-review-ink"
                        data-testid={`author-preview-gt-${item.groundTruth.id}-category`}
                      >
                        <TriangleAlert
                          className="mt-1 size-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        {categoryInfo.description}
                      </span>
                    ) : null}
                    {categoryInfo.kind === 'coco-undisplayed' ? (
                      <span
                        className="mt-1 flex items-start gap-1 text-sm text-info-ink"
                        data-testid={`author-preview-gt-${item.groundTruth.id}-category`}
                      >
                        <Info
                          className="mt-1 size-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        {categoryInfo.description}
                      </span>
                    ) : null}
                    {item.hasOverlapCandidate ? (
                      <span className="mt-1 block text-sm text-muted">
                        最接近的 AI 框 IoU = {item.bestIou.toFixed(2)}
                      </span>
                    ) : null}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <div className="rounded-control border border-brand/30 bg-brand-soft/60 p-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-brand-ink">
          <TriangleAlert className="size-4" aria-hidden="true" />
          这张图可以讲
        </h3>
        {summary.knowledgePoints.length > 0 ? (
          <ul className="mt-2 flex flex-wrap gap-2" data-testid="author-knowledge-points">
            {summary.knowledgePoints.map((point) => (
              <li
                key={point.id}
                className="rounded-pill border border-brand/40 bg-surface px-2.5 py-1 text-sm text-brand-ink"
              >
                {point.label}
              </li>
            ))}
          </ul>
        ) : (
          <p
            className="mt-2 text-sm leading-relaxed text-secondary"
            data-testid="author-knowledge-empty"
            data-empty-kind={knowledgeEmpty.kind}
          >
            {knowledgeEmpty.text}
          </p>
        )}
      </div>

      <p className="text-sm leading-relaxed text-muted">
        预览使用全部 AI 结果（置信度 ≥ {CONF_FLOOR}），不套用检测页的滑块；拖动标准框或修改占用答案后会立即重算。
      </p>
    </div>
  )
}
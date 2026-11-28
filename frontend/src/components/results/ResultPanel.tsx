// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-22，R3B；修改：R3B-fix1 2026-11-22；修改：R4A 2026-11-22；修改：R5A 2026-11-24；修改：R7 2026-11-28
import { BookOpen, CircleAlert, CircleQuestionMark } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'

import { CONF_FLOOR, MAX_DISPLAY_THRESHOLD } from '../../config/detection'
import { getKnowledgeCard } from '../../content/knowledgeCards'
import { compareSample } from '../../lib/compare'
import {
  statusCountEntries,
  summarizeDetections,
} from '../../lib/detectionResults'
import { useCaseStore } from '../../store/caseStore'
import { useLiveDetections } from '../../lib/useLiveDetections'
import { KnowledgeCard } from '../knowledge/KnowledgeCard'
import { Button, Card, EmptyState, Slider, StatusBadge } from '../ui'
import { CorrectionFlow, type CorrectionContext } from './CorrectionFlow'

const THRESHOLD_HELP =
  '滑块只是筛选本次识别的结果，不会重新运行模型；模型本次没有检出的物体，调低阈值也不会出现。'
const SAMPLE_THRESHOLD_HELP =
  '滑块只是筛选这份预存结果，不会重新运行模型；模型这次没有检出的物体，调低阈值也不会出现。'

export function ResultPanel() {
  const navigate = useNavigate()
  const imageUrl = useCaseStore((state) => state.imageUrl)
  const sample = useCaseStore((state) => state.sample)
  const threshold = useCaseStore((state) => state.threshold)
  const setThreshold = useCaseStore((state) => state.setThreshold)
  const selectedTargetId = useCaseStore((state) => state.selectedTargetId)
  const hoveredTargetId = useCaseStore((state) => state.hoveredTargetId)
  const setSelectedTarget = useCaseStore((state) => state.setSelectedTarget)
  const setHoveredTarget = useCaseStore((state) => state.setHoveredTarget)
  const showAiErrors = useCaseStore((state) => state.showAiErrors)
  const detections = useLiveDetections()

  const summary = useMemo(
    () => summarizeDetections(detections, threshold),
    [detections, threshold],
  )
  const comparison = useMemo(
    () => (sample ? compareSample(sample, detections ?? [], threshold) : null),
    [detections, sample, threshold],
  )
  const missedItems = useMemo(
    () =>
      sample && showAiErrors && comparison
        ? comparison.groundTruth.filter((item) => item.issues.length > 0)
        : [],
    [comparison, sample, showAiErrors],
  )
  const [correctionState, setCorrectionState] = useState<{
    caseKey: string
    context: CorrectionContext
  } | null>(null)
  // 空结果时的“为什么可能没检测到”卡片，只在本页展开，不写进成绩或示例数据。
  const [showUnknownCard, setShowUnknownCard] = useState(false)
  const unknownCard = getKnowledgeCard('unknown-class')
  const itemRefs = useRef(new Map<string, HTMLButtonElement>())
  const correctionRef = useRef<HTMLDivElement>(null)

  // 人工判错只属于当前图片；换示例或重新上传后，旧上下文自然失效。
  const caseKey = `${imageUrl ?? ''}|${sample?.id ?? ''}`
  const correctionContext =
    correctionState?.caseKey === caseKey ? correctionState.context : null

  useEffect(() => {
    const panel = correctionRef.current
    if (!panel) {
      return
    }
    const aside = panel.closest('aside')
    if (!aside) {
      panel.scrollIntoView({ block: 'start', behavior: 'auto' })
      return
    }
    // 右侧面板本身滚动，scrollIntoView 只保证“能看见”，这里再把面板顶端
    // 拉到面板顶部附近，避免 1366×768 下卡片下半截被页脚挡住。
    const offset =
      panel.getBoundingClientRect().top -
      aside.getBoundingClientRect().top -
      12
    aside.scrollBy({ top: offset, behavior: 'auto' })
  }, [correctionContext])

  // 画布上点框后，把列表里对应的那一项滚到能看见的位置。
  useEffect(() => {
    if (!selectedTargetId) {
      return
    }
    itemRefs.current.get(selectedTargetId)?.scrollIntoView({ block: 'nearest' })
  }, [selectedTargetId])

  // 阈值调高后，原来选中的目标可能被筛掉，同步清空选择，避免画布和列表不一致。
  useEffect(() => {
    if (!selectedTargetId || !detections) {
      return
    }
    const target = detections.find((item) => item.id === selectedTargetId)
    if (!target || target.confidence < threshold) {
      setSelectedTarget(null)
    }
  }, [detections, selectedTargetId, setSelectedTarget, threshold])

  const highlightId = hoveredTargetId ?? selectedTargetId

  const goLearn = () => {
    if (imageUrl) {
      navigate('/learn')
    }
  }

  const goPractice = () => {
    if (sample) {
      navigate('/practice')
    }
  }

  return (
    <Card className="p-4" data-testid="result-panel">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold text-primary">检测结果</h2>
        <span className="text-sm text-muted">{sample ? '预存结果' : '本次推理'}</span>
      </div>

      <Slider
        className="mt-3"
        label="置信度阈值"
        value={threshold}
        min={CONF_FLOOR}
        max={MAX_DISPLAY_THRESHOLD}
        step={0.01}
        disabled={!detections}
        onChange={setThreshold}
        help={sample ? SAMPLE_THRESHOLD_HELP : THRESHOLD_HELP}
      />

      <p
        className="mt-3 rounded-control bg-panel px-3 py-2 text-sm font-medium text-secondary"
        data-testid="result-count"
      >
        显示 {summary.visible.length} / 共 {summary.total} 个检测结果
      </p>

      {!detections ? (
        <EmptyState
          className="px-2 py-6"
          icon={CircleQuestionMark}
          title="还没有检测结果"
          description="上传图片、画好盲道后，点“开始检测”就能看到每个目标的状态和判断依据。"
        />
      ) : (
        <>
          <div
            className="mt-3 grid grid-cols-2 gap-2"
            aria-label="阈值以上的目标状态统计"
            data-testid="result-stats"
          >
            {statusCountEntries(summary.counts).map(({ status, count }) => (
              <div
                key={status}
                className="flex items-center justify-between gap-2 rounded-control border border-line bg-page px-2 py-2"
                data-testid={`stat-${status}`}
              >
                <StatusBadge status={status} className="px-2" />
                <span className="text-sm font-semibold text-primary">{count}</span>
              </div>
            ))}
          </div>

          {summary.visible.length === 0 && missedItems.length === 0 ? (
            <div
              className="mt-3 rounded-control border border-dashed border-line bg-panel/50 px-4 py-6 text-center"
              data-testid="results-empty"
            >
              <p className="text-lg font-semibold text-primary">
                没有检测到模型认识的目标
              </p>
              <p className="mt-2 text-sm leading-relaxed text-secondary">
                模型支持 COCO 的 80 类，本网站只显示其中 12 类常见物体；锥桶、垃圾桶等可能识别不出来。
              </p>
              {summary.total > 0 && (
                <p className="mt-2 text-sm leading-relaxed text-secondary">
                  本次有 {summary.total} 个低分结果被阈值筛掉了，调低阈值可以查看。
                </p>
              )}
              {unknownCard ? (
                <div className="mt-3 flex flex-col items-center gap-2">
                  <button
                    type="button"
                    data-testid="empty-unknown-card-toggle"
                    aria-expanded={showUnknownCard}
                    onClick={() => setShowUnknownCard((value) => !value)}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-pill border border-line bg-surface px-3 py-1 text-sm font-medium text-brand-ink hover:bg-brand-soft"
                  >
                    <BookOpen className="size-3.5 shrink-0" aria-hidden="true" />
                    为什么可能没检测到？看知识点：{unknownCard.title}
                  </button>
                  {showUnknownCard ? (
                    <div className="text-left" data-testid="empty-unknown-card">
                      <KnowledgeCard
                        card={unknownCard}
                        expanded
                        onToggle={() => setShowUnknownCard(false)}
                        onClose={() => setShowUnknownCard(false)}
                      />
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : (
            <div className="mt-4">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-sm font-semibold text-primary">目标列表</h3>
                <span className="text-sm text-muted">
                  {missedItems.length > 0 ? '漏检优先' : '疑似占用优先'}
                </span>
              </div>
              <div
                className="mt-2 max-h-64 space-y-2 overflow-y-auto pr-1"
                data-testid="target-list"
                aria-label={`检测目标，共 ${summary.visible.length + missedItems.length} 个`}
              >
                {missedItems.map((item) => (
                  <div
                    key={`missed-${item.groundTruth.id}`}
                    data-testid={`sample-missed-${item.groundTruth.id}`}
                    className="rounded-control border border-dashed border-secondary/30 bg-panel/50 px-3 py-2"
                  >
                    <p className="flex items-center gap-2 font-semibold text-suspected-ink">
                      <CircleAlert className="size-4 shrink-0" aria-hidden="true" />
                      <span>AI 漏掉了：{item.groundTruth.label_zh}</span>
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-secondary">
                      标准答案框已在画布上用深灰虚线标出。
                    </p>
                  </div>
                ))}

                {summary.visible.map((target) => {
                  const selected = target.id === selectedTargetId
                  const active = target.id === highlightId
                  return (
                    <div
                      key={target.id}
                      className={`rounded-control border transition-colors duration-150 ${
                        selected
                          ? 'border-brand bg-brand-soft/60'
                          : active
                            ? 'border-brand/50 bg-surface-hover'
                            : 'border-line bg-surface hover:bg-surface-hover'
                      }`}
                    >
                      <button
                        ref={(element) => {
                          if (element) {
                            itemRefs.current.set(target.id, element)
                          } else {
                            itemRefs.current.delete(target.id)
                          }
                        }}
                        type="button"
                        data-testid={`target-item-${target.id}`}
                        aria-pressed={selected}
                        onClick={() => {
                          setSelectedTarget(target.id)
                          setHoveredTarget(null)
                        }}
                        onMouseEnter={() => setHoveredTarget(target.id)}
                        onMouseLeave={() => setHoveredTarget(null)}
                        onFocus={() => setHoveredTarget(target.id)}
                        onBlur={() => setHoveredTarget(null)}
                        className="w-full rounded-t-control px-3 pb-2 pt-2 text-left"
                      >
                        <span className="flex items-start justify-between gap-3">
                          <span className="font-semibold text-primary">
                            {target.label_zh}
                          </span>
                          <span className="text-sm font-semibold text-brand-ink">
                            {Math.round(target.confidence * 100)}%
                          </span>
                        </span>
                        <span className="mt-2 flex flex-wrap items-center gap-2">
                          <StatusBadge status={target.status} />
                        </span>
                        <span className="mt-2 block text-sm leading-relaxed text-secondary">
                          <span className="font-medium text-primary">判断依据：</span>
                          {target.reason}
                        </span>
                      </button>
                      {!sample ? (
                        <div className="px-3 pb-2">
                          <button
                            type="button"
                            data-testid={`report-ai-wrong-${target.id}`}
                            aria-label={`我觉得 AI 错了：${target.label_zh}`}
                            onClick={() => {
                              setSelectedTarget(target.id)
                              setCorrectionState({
                                caseKey,
                                context: {
                                  kind: 'item',
                                  label: target.label_zh,
                                },
                              })
                            }}
                            className="inline-flex min-h-8 items-center rounded-control px-1 text-sm font-medium text-brand-ink hover:underline"
                          >
                            我觉得 AI 错了
                          </button>
                        </div>
                      ) : null}
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {!sample ? (
            <div className="mt-2 flex justify-end">
              <button
                type="button"
                data-testid="report-ai-missed"
                onClick={() =>
                  setCorrectionState({
                    caseKey,
                    context: { kind: 'missing', label: 'AI 漏掉了东西' },
                  })
                }
                className="inline-flex min-h-9 items-center rounded-control px-2 text-sm font-medium text-brand-ink hover:bg-brand-soft"
              >
                AI 漏掉了东西
              </button>
            </div>
          ) : null}
        </>
      )}

      {!sample && correctionContext ? (
        <div ref={correctionRef} className="mt-3">
          <CorrectionFlow
            key={`${correctionContext.kind}-${correctionContext.label}`}
            context={correctionContext}
            onClose={() => setCorrectionState(null)}
          />
        </div>
      ) : null}

      <div className="mt-4 border-t border-line pt-4">
        <Button
          className="w-full"
          size="lg"
          onClick={goLearn}
          disabled={!imageUrl}
          title={!imageUrl ? '请先载入一张图片' : undefined}
        >
          进入教学模式
        </Button>
        <Button
          className="mt-2 w-full"
          variant="secondary"
          disabled={!sample}
          onClick={goPractice}
          title={!sample ? '在预设示例上可用' : undefined}
        >
          先猜后看练习
        </Button>
        <p className="mt-2 text-center text-sm text-muted">
          {sample
            ? '练习只用于有标准答案的预设示例。'
            : '先猜后看练习在预设示例上可用。'}
        </p>
      </div>
    </Card>
  )
}
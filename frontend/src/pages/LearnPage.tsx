// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2；修改：R2-fix1 2026-11-21；修改：R3A 2026-11-21；修改：R3B 2026-11-22；修改：R6A 2026-11-26；修改：R6A-fix1 2026-11-26；修改：R6B 2026-11-26；修改：R7 2026-11-28；修改：R7-fix1 2026-11-28
import {
  Image as ImageIcon,
  Images,
  Info,
  LoaderCircle,
  TriangleAlert,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'

import { CaseThumbnail } from '../components/canvas/CaseThumbnail'
import { SampleGallery } from '../components/canvas/SampleGallery'
import { LessonHeading, LessonSummary } from '../components/learn/LessonSection'
import { DetectionSourceTag } from '../components/learn/DetectionSourceTag'
import { ErrorCaseSection } from '../components/learn/ErrorCaseSection'
import { IouBoard } from '../components/learn/IouBoard'
import { PolygonDemo } from '../components/learn/PolygonDemo'
import { QuizSection } from '../components/learn/QuizSection'
import { StepWalkthrough } from '../components/learn/StepWalkthrough'
import { ThresholdLab } from '../components/learn/ThresholdLab'
import { Button, buttonStyles, Card, DemoTag } from '../components/ui'
import { lessons } from '../content/lessons'
import { knowledgeCards } from '../content/knowledgeCards'
import { iouChallenges } from '../content/iouChallenges'
import { quizQuestions } from '../content/quiz'
import { feedbackTemplates } from '../content/feedbackTemplates'
import { detectionSourceKind } from '../lib/detectionSource'
import { decodeHashId } from '../lib/safeHash'
import { featuredSample, loadSample, loadSampleIndex, sampleImageSrc } from '../lib/samples'
import { cn } from '../lib/cn'
import { useCaseStore } from '../store/caseStore'

const page = lessons.page
const sectionIds = ['steps', 'threshold', 'polygon', 'iou', 'errors', 'quiz'] as const
type SectionId = (typeof sectionIds)[number]

/**
 * 只要还有一条内容标着 draft: true，页面就显示“教学草稿”徽章；
 * 全部审核完并改成 false 后徽章自动消失（与 docs/内容填写指南.md 的说明一致）。
 */
const hasDraftContent =
  lessons.draft ||
  feedbackTemplates.draft ||
  iouChallenges.draft ||
  quizQuestions.some((question) => question.draft) ||
  knowledgeCards.some((card) => card.draft)

const sectionEntries: Array<{ id: SectionId; title: string; know: string }> = [
  { id: 'steps', ...lessons.sections.steps },
  { id: 'threshold', ...lessons.sections.threshold },
  { id: 'polygon', ...lessons.sections.polygon },
  { id: 'iou', ...lessons.sections.iou },
  { id: 'errors', ...lessons.sections.errors },
  { id: 'quiz', ...lessons.sections.quiz },
]

export function LearnPage() {
  // 教学模式与检测页共用同一份“当前案例”，只读取已有数据，不在这里改检测结果。
  const imageUrl = useCaseStore((state) => state.imageUrl)
  const imageName = useCaseStore((state) => state.imageName)
  const imageWidth = useCaseStore((state) => state.imageWidth)
  const imageHeight = useCaseStore((state) => state.imageHeight)
  const polygons = useCaseStore((state) => state.polygons)
  const detections = useCaseStore((state) => state.detections)
  const sample = useCaseStore((state) => state.sample)
  const source = useCaseStore((state) => state.source)
  const loadSampleCase = useCaseStore((state) => state.loadSampleCase)
  const location = useLocation()

  const [autoLoading, setAutoLoading] = useState(
    () => !useCaseStore.getState().imageUrl,
  )
  const [autoLoaded, setAutoLoaded] = useState(false)
  const [autoError, setAutoError] = useState<string | null>(null)
  const [autoAttempt, setAutoAttempt] = useState(0)
  const [galleryOpen, setGalleryOpen] = useState(false)
  const [activeSection, setActiveSection] = useState<SectionId>('steps')
  const alignedHash = useRef<string | null>(null)

  // 直接打开 /learn 时没有当前案例：载入 featured 示例，并在页面上说明正在使用示例图片。
  useEffect(() => {
    const current = useCaseStore.getState()
    if (current.imageUrl) {
      return
    }
    let active = true

    const loadFeatured = async () => {
      const entries = await loadSampleIndex()
      const entry = featuredSample(entries)
      if (!entry) {
        throw new Error('还没有精选示例。')
      }
      const loaded = await loadSample(entry.id)
      if (!active) {
        return
      }
      loadSampleCase(loaded, sampleImageSrc(loaded.image))
      setAutoLoaded(true)
    }

    void loadFeatured()
      .catch((reason: unknown) => {
        if (active) {
          setAutoError(
            reason instanceof Error ? reason.message : page.sampleLoadFailed,
          )
        }
      })
      .finally(() => {
        if (active) {
          setAutoLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [autoAttempt, loadSampleCase])

  // 目录高亮：以视口上方约 128px 为判定线，滚动时更新当前小节。
  useEffect(() => {
    const updateActive = () => {
      const elements = sectionIds
        .map((id) => document.getElementById(id))
        .filter((element): element is HTMLElement => Boolean(element))
      if (elements.length === 0) {
        return
      }
      let current = elements[0].id as SectionId
      for (const element of elements) {
        if (element.getBoundingClientRect().top <= 128) {
          current = element.id as SectionId
        }
      }
      const atBottom =
        window.scrollY + window.innerHeight >=
        document.documentElement.scrollHeight - 4
      if (atBottom) {
        current = elements[elements.length - 1].id as SectionId
      }
      setActiveSection((previous) => (previous === current ? previous : current))
    }

    updateActive()
    window.addEventListener('scroll', updateActive, { passive: true })
    window.addEventListener('resize', updateActive)
    return () => {
      window.removeEventListener('scroll', updateActive)
      window.removeEventListener('resize', updateActive)
    }
  }, [imageUrl, autoLoading, detections?.length, polygons.length])

  // 深链接可能在示例图片载入前就触发滚动；图片就位后再对齐一次。
  useEffect(() => {
    if (!imageUrl || !location.hash || alignedHash.current === location.hash) {
      return
    }
    // 坏锚点（如 #%E0%A4%A）不能被当成异常：安全解析后不是已知小节就直接跳过。
    const id = decodeHashId(location.hash)
    if (!sectionIds.includes(id as SectionId)) {
      return
    }
    alignedHash.current = location.hash
    const timer = window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'instant', block: 'start' })
    }, 120)
    return () => window.clearTimeout(timer)
  }, [imageUrl, location.hash])

  const chooseSample = useCallback(
    async (id: string) => {
      const loaded = await loadSample(id)
      const previousUrl = useCaseStore.getState().imageUrl
      loadSampleCase(loaded, sampleImageSrc(loaded.image))
      if (previousUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(previousUrl)
      }
      setAutoLoaded(false)
      setAutoError(null)
      setGalleryOpen(false)
    },
    [loadSampleCase],
  )

  const showSampleNotice = source === 'sample' && Boolean(sample)
  const sourceKind = detectionSourceKind(source, sample)
  const thumbnailNote =
    sourceKind === 'placeholder'
      ? page.thumbnailPlaceholderNote
      : sourceKind === 'stored'
        ? page.thumbnailStoredNote
        : page.thumbnailUploadedNote

  return (
    <div>
      <header className="mb-6">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-medium text-brand-ink">{page.eyebrow}</p>
          {hasDraftContent ? (
            <span
              data-testid="learn-draft-badge"
              className="rounded-pill border border-line bg-surface px-2.5 py-0.5 text-sm text-muted"
            >
              {page.draftBadge}
            </span>
          ) : null}
        </div>
        <h1 className="mt-1 text-2xl font-bold text-primary">{page.title}</h1>
        <p className="mt-1 max-w-3xl text-sm leading-relaxed text-secondary">
          {page.intro}
        </p>
      </header>

      {imageUrl ? (
        <Card
          className="mb-6"
          data-testid="learn-case-banner"
          data-source-kind={sourceKind}
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="w-full shrink-0 sm:w-[280px]">
              <CaseThumbnail />
              <DetectionSourceTag kind={sourceKind} className="mt-2 inline-flex" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-medium text-brand-ink">{page.currentCase}</p>
                {showSampleNotice ? (
                  <span
                    data-testid="learn-sample-notice"
                    data-auto-loaded={autoLoaded ? 'true' : 'false'}
                    className="inline-flex items-center gap-1.5 rounded-pill bg-brand-soft px-2.5 py-1 text-sm font-medium text-brand-ink"
                  >
                    <Info className="size-3.5" aria-hidden="true" />
                    {page.autoSampleNotice}
                  </span>
                ) : null}
                {sample?.placeholder ? (
                  <DemoTag text="教学示意 · 占位示例" />
                ) : null}
              </div>
              <p className="mt-1 break-all text-lg font-semibold text-primary">
                {sample?.title ?? imageName ?? '未命名图片'}
              </p>
              <div
                className="mt-1 flex flex-wrap gap-x-4 text-sm text-secondary"
                data-testid="learn-image-meta"
              >
                <span className="min-w-0 break-all">{imageName ?? '未命名图片'}</span>
                <span>
                  {page.imageMeta} {imageWidth} × {imageHeight}
                </span>
                <span>
                  {page.polygonMeta} {polygons.length} 个
                </span>
                <span>
                  {page.detectionMeta} {detections?.length ?? 0} 个
                </span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-secondary">
                {showSampleNotice ? page.sampleSourceNote : page.uploadedSourceNote}
              </p>
              <p className="mt-0.5 text-sm text-muted">{thumbnailNote}</p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <Button variant="secondary" onClick={() => setGalleryOpen(true)}>
                <Images className="size-4" aria-hidden="true" />
                {page.chooseSample}
              </Button>
              <Link to="/detect" className={buttonStyles('secondary', 'md')}>
                {page.changeImage}
              </Link>
            </div>
          </div>
        </Card>
      ) : (
        <Card className="mb-6" data-testid="learn-case-banner">
          {autoError ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <TriangleAlert className="mt-0.5 size-5 shrink-0 text-suspected" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-primary">{page.sampleLoadFailed}</p>
                  <p className="mt-1 text-sm text-secondary">{autoError}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  onClick={() => {
                    setAutoLoading(true)
                    setAutoError(null)
                    setAutoAttempt((value) => value + 1)
                  }}
                >
                  重试
                </Button>
                <Link to="/detect" className={buttonStyles('secondary', 'md')}>
                  {page.changeImage}
                </Link>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              {autoLoading ? (
                <LoaderCircle className="size-5 animate-spin text-brand-ink" aria-hidden="true" />
              ) : (
                <ImageIcon className="size-5 text-secondary" aria-hidden="true" />
              )}
              <div>
                <p className="font-semibold text-primary">
                  {autoLoading ? page.loadingSample : page.noCase}
                </p>
                <p className="mt-0.5 text-sm text-secondary">{page.noCaseHint}</p>
              </div>
            </div>
          )}
        </Card>
      )}

      <div className="grid gap-8 lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="self-start lg:sticky lg:top-24" aria-label="教学页目录">
          <Card className="p-4">
            <div className="flex items-center gap-3 border-b border-line pb-3">
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt={`当前案例缩略图：${imageName ?? '未命名图片'}`}
                  className="size-10 shrink-0 rounded-control border border-line object-cover"
                />
              ) : (
                <span className="flex size-10 shrink-0 items-center justify-center rounded-control bg-panel text-secondary">
                  <ImageIcon className="size-5" aria-hidden="true" />
                </span>
              )}
              <div className="min-w-0">
                <p className="text-sm font-medium text-primary">{page.currentCase}</p>
                <p className="truncate text-sm text-muted">
                  {imageName ?? (autoLoading ? page.loadingSample : page.noCase)}
                </p>
              </div>
            </div>
            <nav aria-label="本页目录" className="mt-3">
              <ol className="space-y-1">
                {sectionEntries.map((section, index) => {
                  const active = activeSection === section.id
                  return (
                    <li key={section.id}>
                      <a
                        href={`#${section.id}`}
                        data-testid={`learn-toc-${section.id}`}
                        aria-current={active ? 'location' : undefined}
                        className={cn(
                          'flex items-center gap-2 rounded-control px-2 py-2 text-sm transition-colors duration-150',
                          active
                            ? 'bg-brand-soft font-semibold text-brand-ink'
                            : 'text-secondary hover:bg-panel hover:text-primary',
                        )}
                      >
                        <span
                          className={cn(
                            'w-4 text-right text-sm',
                            active ? 'text-brand-ink' : 'text-muted',
                          )}
                        >
                          {index + 1}
                        </span>
                        {section.title}
                      </a>
                    </li>
                  )
                })}
              </ol>
            </nav>
          </Card>
        </aside>

        <div className="min-w-0 space-y-5">
          <section id="steps" className="scroll-mt-24" data-testid="learn-section-steps">
            <Card>
              <LessonHeading
                number={1}
                title={lessons.sections.steps.title}
                know={lessons.sections.steps.know}
              />
              {imageUrl ? (
                <div className="mt-5">
                  <p className="mb-4 rounded-control bg-panel px-3 py-2 text-sm leading-relaxed text-secondary">
                    {lessons.sections.steps.intro}
                  </p>
                  <StepWalkthrough
                    key={`steps-${sample?.id ?? imageUrl}`}
                    imageUrl={imageUrl}
                    imageWidth={imageWidth}
                    imageHeight={imageHeight}
                    imageName={imageName ?? '未命名图片'}
                    copy={lessons.sections.steps}
                  />
                </div>
              ) : (
                <p className="mt-6 rounded-control bg-panel px-4 py-8 text-center text-sm text-secondary">
                  {autoLoading ? page.loadingSample : page.noCaseHint}
                </p>
              )}
              <LessonSummary>{lessons.sections.steps.summary}</LessonSummary>
            </Card>
          </section>

          <section
            id="threshold"
            className="scroll-mt-24"
            data-testid="learn-section-threshold"
          >
            <Card>
              <LessonHeading
                number={2}
                title={lessons.sections.threshold.title}
                know={lessons.sections.threshold.know}
              />
              {imageUrl ? (
                <div className="mt-5">
                  <p className="mb-4 text-sm leading-relaxed text-secondary">
                    {lessons.sections.threshold.intro}
                  </p>
                  <ThresholdLab copy={lessons.sections.threshold} />
                </div>
              ) : (
                <p className="mt-6 rounded-control bg-panel px-4 py-8 text-center text-sm text-secondary">
                  {autoLoading ? page.loadingSample : page.noCaseHint}
                </p>
              )}
              <LessonSummary>{lessons.sections.threshold.summary}</LessonSummary>
            </Card>
          </section>

          <section
            id="polygon"
            className="scroll-mt-24"
            data-testid="learn-section-polygon"
          >
            <Card>
              <LessonHeading
                number={3}
                title={lessons.sections.polygon.title}
                know={lessons.sections.polygon.know}
              />
              {imageUrl ? (
                <div className="mt-5">
                  <p className="mb-4 text-sm leading-relaxed text-secondary">
                    {lessons.sections.polygon.intro}
                  </p>
                  <PolygonDemo
                    key={`polygon-${sample?.id ?? imageUrl}`}
                    imageUrl={imageUrl}
                    imageWidth={imageWidth}
                    imageHeight={imageHeight}
                    imageName={imageName ?? '未命名图片'}
                    copy={lessons.sections.polygon}
                  />
                </div>
              ) : (
                <p className="mt-6 rounded-control bg-panel px-4 py-8 text-center text-sm text-secondary">
                  {autoLoading ? page.loadingSample : page.noCaseHint}
                </p>
              )}
              <LessonSummary>{lessons.sections.polygon.summary}</LessonSummary>
            </Card>
          </section>

          <section id="iou" className="scroll-mt-24" data-testid="learn-section-iou">
            <Card>
              <LessonHeading
                number={4}
                title={lessons.sections.iou.title}
                know={lessons.sections.iou.know}
              />
              <div className="mt-5">
                <p className="mb-4 text-sm leading-relaxed text-secondary">
                  {lessons.sections.iou.intro}
                </p>
                <IouBoard copy={lessons.sections.iou} />
                <div className="mt-4 rounded-card border border-line bg-surface p-5">
                  <h3 className="text-lg font-semibold text-primary">
                    {lessons.sections.iou.purposesTitle}
                  </h3>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {lessons.sections.iou.purposes.map((purpose) => (
                      <div
                        key={purpose.title}
                        className="rounded-control border border-line bg-panel/60 p-3"
                      >
                        <p className="text-sm font-semibold text-primary">
                          {purpose.title}
                        </p>
                        <p className="mt-1 text-sm leading-relaxed text-secondary">
                          {purpose.body}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <LessonSummary>{lessons.sections.iou.summary}</LessonSummary>
            </Card>
          </section>

          <section id="errors" className="scroll-mt-24" data-testid="learn-section-errors">
            <Card>
              <LessonHeading
                number={5}
                title={lessons.sections.errors.title}
                know={lessons.sections.errors.know}
              />
              <div className="mt-5">
                <ErrorCaseSection copy={lessons.sections.errors} />
              </div>
              <LessonSummary>{lessons.sections.errors.summary}</LessonSummary>
            </Card>
          </section>

          <section id="quiz" className="scroll-mt-24" data-testid="learn-section-quiz">
            <Card>
              <LessonHeading
                number={6}
                title={lessons.sections.quiz.title}
                know={lessons.sections.quiz.know}
              />
              <QuizSection />
              <LessonSummary>{lessons.sections.quiz.summary}</LessonSummary>
            </Card>
          </section>
        </div>
      </div>

      <SampleGallery
        open={galleryOpen}
        onClose={() => setGalleryOpen(false)}
        onSelect={chooseSample}
      />
    </div>
  )
}
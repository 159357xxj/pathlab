// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-23，R4B；修改：R4B-fix1 2026-11-23
import {
  Check,
  ClipboardCopy,
  Download,
  FileJson,
  Image as ImageIcon,
  LoaderCircle,
  Pencil,
  Play,
  Trash2,
  TriangleAlert,
  Undo2,
  Upload,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { AuthorCanvas } from '../components/author/AuthorCanvas'
import { AuthorGroundTruthPanel } from '../components/author/AuthorGroundTruthPanel'
import { AuthorPreviewPanel } from '../components/author/AuthorPreviewPanel'
import { RegionList } from '../components/canvas/RegionList'
import {
  Button,
  Card,
  DemoTag,
  EmptyState,
  StatusBadge,
  Switch,
  Toast,
  type ToastTone,
} from '../components/ui'
import {
  ACCEPTED_IMAGE_TYPES,
  DEFAULT_DISPLAY_THRESHOLD,
} from '../config/detection'
import type { DetectionTargetData, GroundTruth } from '../content/schema'
import {
  DEFAULT_AUTHOR_META,
  ERROR_CASE_OPTIONS,
  buildAuthorIndexEntry,
  buildAuthorPreview,
  buildAuthorSample,
  detectionLooksAdopted,
  groundTruthFromBox,
  groundTruthFromDetection,
  imageExtensionForFile,
  imageFileNameForId,
  nextSampleId,
  parseAuthorDraft,
  type AuthorMeta,
} from '../lib/authorSample'
import {
  DetectApiError,
  polygonsForRequest,
  requestDetection,
} from '../lib/detectApi'
import type { Box } from '../lib/geometry'
import {
  loadImageDimensions,
  orientationMatches,
  validateImageFile,
} from '../lib/image'
import { loadSampleIndex } from '../lib/samples'
import { useCaseStore } from '../store/caseStore'

interface Notice {
  id: number
  tone: ToastTone
  title: string
  body?: string
}

const FIELD_CLASS =
  'h-10 w-full rounded-control border border-line bg-surface px-3 text-sm text-primary placeholder:text-muted'
const TEXTAREA_CLASS =
  'w-full resize-y rounded-control border border-line bg-surface px-3 py-2 text-sm leading-relaxed text-primary placeholder:text-muted'
const LABEL_CLASS = 'mb-1 block text-sm font-medium text-primary'

export function AuthorPage() {
  const imageUrl = useCaseStore((state) => state.imageUrl)
  const imageFile = useCaseStore((state) => state.imageFile)
  const imageWidth = useCaseStore((state) => state.imageWidth)
  const imageHeight = useCaseStore((state) => state.imageHeight)
  const imageName = useCaseStore((state) => state.imageName)
  const polygons = useCaseStore((state) => state.polygons)
  const isDrawing = useCaseStore((state) => state.isDrawing)
  const draftPoints = useCaseStore((state) => state.draftPoints)
  const editingPolygonId = useCaseStore((state) => state.editingPolygonId)
  const startDrawing = useCaseStore((state) => state.startDrawing)
  const cancelDrawing = useCaseStore((state) => state.cancelDrawing)
  const finishDrawing = useCaseStore((state) => state.finishDrawing)
  const undo = useCaseStore((state) => state.undo)
  const deletePolygon = useCaseStore((state) => state.deletePolygon)
  const clearPolygons = useCaseStore((state) => state.clearPolygons)
  const setPolygons = useCaseStore((state) => state.setPolygons)
  const setImage = useCaseStore((state) => state.setImage)
  const setLayer = useCaseStore((state) => state.setLayer)

  const [meta, setMeta] = useState<AuthorMeta>(DEFAULT_AUTHOR_META)
  const [detections, setDetections] = useState<DetectionTargetData[] | null>(null)
  const [groundTruth, setGroundTruth] = useState<GroundTruth[]>([])
  const [selectedGroundTruthId, setSelectedGroundTruthId] = useState<string | null>(
    null,
  )
  const [existingIds, setExistingIds] = useState<string[]>([])
  const [notice, setNotice] = useState<Notice | null>(null)
  const [uploading, setUploading] = useState(false)
  const [detecting, setDetecting] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)
  const [exportErrors, setExportErrors] = useState<string[]>([])
  const [exportedId, setExportedId] = useState<string | null>(null)
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'manual'>(
    'idle',
  )

  const inputRef = useRef<HTMLInputElement>(null)
  const draftInputRef = useRef<HTMLInputElement>(null)
  const noticeSequence = useRef(0)
  const uploadSequence = useRef(0)
  const detectionSequence = useRef(0)
  const idWasAuto = useRef(true)
  const indexEntryRef = useRef<HTMLTextAreaElement>(null)

  const showNotice = useCallback(
    (tone: ToastTone, title: string, body?: string) => {
      noticeSequence.current += 1
      setNotice({ id: noticeSequence.current, tone, title, body })
    },
    [],
  )

  const closeNotice = useCallback(() => setNotice(null), [])

  const extension = imageExtensionForFile(imageFile)
  const photoFile = imageFileNameForId(meta.id, extension)
  const preview = useMemo(
    () => buildAuthorPreview(polygons, detections, groundTruth),
    [detections, groundTruth, polygons],
  )
  const indexEntry = useMemo(
    () => buildAuthorIndexEntry(meta, extension),
    [extension, meta],
  )
  const indexText = `${JSON.stringify(indexEntry, null, 2)}\n`
  const canCopyIndex =
    Boolean(meta.title.trim()) &&
    Boolean(meta.description.trim()) &&
    /^sample-\d{2}$/.test(meta.id)
  const idExists = existingIds.includes(meta.id)
  const photoReady = Boolean(imageUrl && imageFile)

  useEffect(() => {
    // /author 不复用检测页载入的预设示例；上传中的图片可以保留。
    setLayer('image', true)
    setLayer('blindPath', true)
    if (useCaseStore.getState().source === 'sample') {
      useCaseStore.getState().clearCase()
    }
    let active = true
    loadSampleIndex()
      .then((entries) => {
        if (!active) {
          return
        }
        const ids = entries.map((entry) => entry.id)
        setExistingIds(ids)
        if (idWasAuto.current) {
          setMeta((current) => ({ ...current, id: nextSampleId(ids) }))
        }
      })
      .catch(() => {
        // 内容目录读不到时仍可制作；导出后按指南手工检查。
      })
    return () => {
      active = false
    }
  }, [setLayer])

  const updateMeta = <K extends keyof AuthorMeta>(
    key: K,
    value: AuthorMeta[K],
  ) => {
    setMeta((current) => ({ ...current, [key]: value }))
    setExportedId(null)
    setCopyStatus('idle')
  }

  const resetWork = () => {
    setDetections(null)
    setGroundTruth([])
    setSelectedGroundTruthId(null)
    setExportErrors([])
    setExportedId(null)
    setCopyStatus('idle')
  }

  const uploadFile = useCallback(
    async (file: File) => {
      uploadSequence.current += 1
      const sequence = uploadSequence.current
      setUploading(true)
      try {
        const validation = await validateImageFile(file)
        if (sequence !== uploadSequence.current) {
          return
        }
        if (!validation.ok) {
          showNotice('error', '无法使用这张图片', validation.message)
          return
        }
        const objectUrl = URL.createObjectURL(file)
        try {
          const dimensions = await loadImageDimensions(objectUrl)
          if (sequence !== uploadSequence.current) {
            URL.revokeObjectURL(objectUrl)
            return
          }
          const previousUrl = useCaseStore.getState().imageUrl
          setImage({
            source: 'upload',
            sampleId: null,
            imageUrl: objectUrl,
            imageFile: file,
            imageWidth: dimensions.width,
            imageHeight: dimensions.height,
            imageName: file.name || '未命名图片',
          })
          if (previousUrl?.startsWith('blob:')) {
            URL.revokeObjectURL(previousUrl)
          }
          setMeta((current) => ({
            ...DEFAULT_AUTHOR_META,
            id: current.id,
          }))
          resetWork()
          showNotice(
            'success',
            '照片已载入',
            '照片只在当前页面使用，不会写入磁盘。先画盲道再运行检测，结果会更完整。',
          )
        } catch {
          URL.revokeObjectURL(objectUrl)
          if (sequence === uploadSequence.current) {
            showNotice('error', '无法读取图片', '请换一张 JPG 或 PNG 图片再试。')
          }
        }
      } finally {
        if (sequence === uploadSequence.current) {
          setUploading(false)
        }
      }
    },
    [setImage, showNotice],
  )

  const handleImageInput = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (file) {
      void uploadFile(file)
    }
  }

  const runDetection = useCallback(async () => {
    const snapshot = useCaseStore.getState()
    if (!snapshot.imageFile || !snapshot.imageUrl) {
      showNotice('error', '还没有照片', '请先选择一张 JPG 或 PNG 照片。')
      return
    }
    detectionSequence.current += 1
    const sequence = detectionSequence.current
    const targetImageUrl = snapshot.imageUrl
    setDetecting(true)
    setExportErrors([])
    try {
      const result = await requestDetection(
        snapshot.imageFile,
        polygonsForRequest(snapshot.polygons),
      )
      if (
        sequence !== detectionSequence.current ||
        useCaseStore.getState().imageUrl !== targetImageUrl
      ) {
        return
      }
      setDetections(result.detections)
      setExportedId(null)
      showNotice(
        'success',
        `检测完成，共 ${result.detections.length} 个结果`,
        result.detections.length > 0
          ? '右侧已同步比对；可采纳 AI 框，也可拖动调整。'
          : '模型没有检出网站展示的 12 类物体。锥桶等 COCO 不认识的障碍物请手动补框。',
      )
      try {
        const browserSize = await loadImageDimensions(targetImageUrl)
        if (!orientationMatches(browserSize, result.image)) {
          showNotice(
            'error',
            '图片方向可能有误',
            `浏览器显示 ${browserSize.width}×${browserSize.height}，后端返回 ${result.image.width}×${result.image.height}。检测框可能错位，请换一张照片。`,
          )
        }
      } catch {
        console.warn('[PathLab] 作者工具：无法再次读取图片尺寸。')
      }
    } catch (error) {
      if (sequence !== detectionSequence.current) {
        return
      }
      if (error instanceof DetectApiError) {
        showNotice('error', error.title, error.message)
      } else {
        console.error('[PathLab] 作者工具检测失败', error)
        showNotice('error', '检测失败', '请检查后端是否启动，然后重试。')
      }
    } finally {
      if (sequence === detectionSequence.current) {
        setDetecting(false)
      }
    }
  }, [showNotice])

  const handleDraw = () => {
    if (!imageUrl) {
      showNotice('info', '请先选择照片', '照片载入后再沿盲道边缘画区域。')
      return
    }
    startDrawing()
  }

  const handleFinish = () => {
    const result = finishDrawing()
    if (result === 'too-few') {
      showNotice('error', '至少需要 3 个顶点', '继续在画布上单击加点，或按 Esc 取消。')
    } else if (result === 'crossing') {
      showNotice('error', '盲道边线不能交叉', '请调整顶点后重试。')
    } else if (result === 'zero-area') {
      showNotice('error', '盲道面积为 0', '顶点不能全在同一条直线上。')
    } else if (result === 'created') {
      showNotice('success', '盲道区域已添加', '可以继续画下一块，或拖动顶点微调。')
    }
  }

  const handleUndo = () => {
    const result = undo()
    if (result === 'point') {
      showNotice('info', '已撤销上一个顶点')
    } else if (result === 'polygon') {
      showNotice('info', '已删除最后一个盲道区域')
    }
  }

  const handleDeletePolygon = () => {
    if (!editingPolygonId) {
      return
    }
    deletePolygon(editingPolygonId)
    showNotice('success', '已删除选中的盲道区域')
  }

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return
      }
      if (confirmClear) {
        setConfirmClear(false)
        return
      }
      if (isDrawing) {
        cancelDrawing()
        showNotice('info', '已取消这一笔', '已完成的盲道区域不受影响。')
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [cancelDrawing, confirmClear, isDrawing, showNotice])

  const createGroundTruth = (box: Box) => {
    const item = groundTruthFromBox(box, groundTruth)
    setGroundTruth((current) => [...current, item])
    setSelectedGroundTruthId(item.id)
    setExportedId(null)
    showNotice('success', '已新画一个标准框', '请在下方为它选择类别和占用情况。')
  }

  const adoptDetection = (detection: DetectionTargetData) => {
    const item = groundTruthFromDetection(detection, groundTruth)
    setGroundTruth((current) => [...current, item])
    setSelectedGroundTruthId(item.id)
    setExportedId(null)
    showNotice(
      'success',
      `已采纳“${detection.label_zh}”`,
      '请在下方确认类别和占用情况，必要时拖动四角或四边调整。',
    )
  }

  const updateGroundTruth = (id: string, next: GroundTruth) => {
    setGroundTruth((current) =>
      current.map((item) => (item.id === id ? next : item)),
    )
    setExportedId(null)
  }

  const deleteGroundTruth = (id: string) => {
    setGroundTruth((current) => current.filter((item) => item.id !== id))
    if (selectedGroundTruthId === id) {
      setSelectedGroundTruthId(null)
    }
    setExportedId(null)
  }

  const resizeGroundTruth = (id: string, box: Box) => {
    const nextBox: [number, number, number, number] = [
      box[0],
      box[1],
      box[2],
      box[3],
    ]
    setGroundTruth((current) =>
      current.map((item) =>
        item.id === id ? { ...item, box: nextBox } : item,
      ),
    )
    setExportedId(null)
  }

  const handleExport = () => {
    const result = buildAuthorSample({
      meta,
      extension,
      width: imageWidth,
      height: imageHeight,
      polygons,
      detections: detections === null ? null : preview.liveDetections,
      groundTruth,
    })
    if (!result.ok) {
      setExportErrors(result.errors)
      setExportedId(null)
      showNotice(
        'error',
        '还不能导出',
        result.errors[0] ?? '请检查示例信息后重试。',
      )
      return
    }
    setExportErrors([])
    const blob = new Blob([result.json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `${result.sample.id}.json`
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 0)
    setExportedId(result.sample.id)
    showNotice(
      'success',
      `已导出 ${result.sample.id}.json`,
      '接下来把照片改成同名图片，和 JSON 一起放进 frontend/public/samples/。',
    )
  }

  const handleCopyIndex = async () => {
    try {
      await navigator.clipboard.writeText(indexText)
      setCopyStatus('copied')
      showNotice('success', 'index.json 条目已复制', '粘贴到数组末尾，记得检查逗号。')
    } catch {
      setCopyStatus('manual')
      indexEntryRef.current?.focus()
      indexEntryRef.current?.select()
      showNotice('info', '请手动复制', '浏览器未允许自动复制，下方文本已选中。')
    }
  }

  const handleDraftPick = () => {
    if (!photoReady) {
      showNotice(
        'info',
        '请先选择同名照片',
        '草稿 JSON 只保存 AI 结果和坐标，不包含图片文件。',
      )
      return
    }
    draftInputRef.current?.click()
  }

  const handleDraftFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file || !photoReady) {
      return
    }
    try {
      const body: unknown = JSON.parse(await file.text())
      const parsed = parseAuthorDraft(body, {
        width: imageWidth,
        height: imageHeight,
      })
      if (!parsed.ok) {
        showNotice('error', '草稿读取失败', parsed.errors[0])
        return
      }
      setPolygons(
        parsed.draft.polygons.map((points, index) => ({
          id: `author-polygon-${index + 1}`,
          points,
        })),
      )
      setDetections(parsed.draft.detections)
      setGroundTruth([])
      setSelectedGroundTruthId(null)
      setExportedId(null)
      setMeta((current) => ({
        ...current,
        title: current.title || parsed.draft.title,
        description: current.description || parsed.draft.description,
      }))
      showNotice(
        'success',
        `草稿已导入，共 ${parsed.draft.detections.length} 个 AI 结果`,
        '继续制作标准框即可；导入草稿不会写入或修改任何文件。',
      )
    } catch {
      showNotice('error', '草稿不是有效 JSON', '请确认选择的是开发者给你的 .json 文件。')
    }
  }

  const stepMessage = !photoReady
    ? '第 1 步：选择一张已经给人脸和车牌打码的照片。'
    : polygons.length === 0
      ? '第 2 步：点“画盲道”，沿盲道边缘单击加点，点击起点或双击完成。'
      : detections === null
        ? '第 3 步：点“运行检测”，取得真实的 AI 结果。'
        : groundTruth.length === 0
          ? '第 4 步：采纳 AI 框或手画标准框，并填写类别、占用情况。'
          : '第 5 步：检查右侧预览，填写示例信息后导出 JSON。'

  return (
    <div className="space-y-5" data-testid="author-page">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-medium text-brand-ink">开发工具</p>
            <DemoTag text="仅开发模式" />
          </div>
          <h1 className="mt-1 text-2xl font-bold text-primary">示例制作工具</h1>
          <p className="mt-1 max-w-3xl text-sm leading-relaxed text-secondary">
            给组员制作预设示例的标准答案。工具只在开发模式可用，不出现在导航；生产构建访问
            <code className="mx-1 rounded bg-panel px-1.5 py-0.5">/author</code>
            会显示 404。制作前请先给照片中的人脸和车牌打码。
          </p>
        </div>
        <div
          className="rounded-control border border-line bg-panel px-3 py-2 text-sm text-secondary"
          data-testid="author-step-message"
        >
          {stepMessage}
        </div>
      </header>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <section className="min-w-0 space-y-4" aria-label="示例画布与标准答案">
          <Card padded={false} className="p-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                onClick={() => inputRef.current?.click()}
                loading={uploading}
                disabled={uploading}
                data-testid="author-upload"
              >
                <Upload className="size-4" aria-hidden="true" />
                {imageUrl ? '换一张照片' : '选择照片'}
              </Button>
              <Button
                variant="secondary"
                onClick={handleDraftPick}
                disabled={uploading || detecting}
                data-testid="author-import-draft"
              >
                <FileJson className="size-4" aria-hidden="true" />
                导入草稿 JSON
              </Button>
              <Button
                onClick={() => void runDetection()}
                loading={detecting}
                disabled={!photoReady || detecting || uploading}
                data-testid="author-detect"
              >
                <Play className="size-4" aria-hidden="true" />
                {detections === null ? '运行检测' : '重新运行检测'}
              </Button>

              <span className="mx-1 hidden h-6 w-px bg-line sm:block" aria-hidden="true" />

              <Button
                variant="secondary"
                onClick={handleDraw}
                disabled={!imageUrl || isDrawing}
                aria-pressed={isDrawing}
                data-testid="author-draw"
              >
                <Pencil className="size-4" aria-hidden="true" />
                {isDrawing ? '绘制中' : '画盲道'}
              </Button>
              <Button
                variant="secondary"
                onClick={handleFinish}
                disabled={!isDrawing || draftPoints.length < 3}
              >
                <Check className="size-4" aria-hidden="true" />
                完成
              </Button>
              <Button
                variant="text"
                onClick={handleUndo}
                disabled={draftPoints.length === 0 && polygons.length === 0}
              >
                <Undo2 className="size-4" aria-hidden="true" />
                撤销
              </Button>
              <Button
                variant="text"
                onClick={handleDeletePolygon}
                disabled={!editingPolygonId}
              >
                <Trash2 className="size-4" aria-hidden="true" />
                删除区域
              </Button>
              <Button
                variant="text"
                onClick={() => setConfirmClear(true)}
                disabled={polygons.length === 0 && draftPoints.length === 0}
              >
                清除盲道
              </Button>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line pt-3 text-sm text-secondary">
              <span data-testid="author-photo-name">
                {imageName ?? '还没有照片'}
              </span>
              {imageUrl ? (
                <span>
                  {imageWidth}×{imageHeight}
                </span>
              ) : null}
              {imageUrl ? (
                <span data-testid="author-photo-size" className="sr-only">
                  {imageWidth}×{imageHeight}
                </span>
              ) : null}
              <span data-testid="author-polygon-count">盲道 {polygons.length} 个</span>
              <span>AI 结果 {detections?.length ?? 0} 个</span>
              <span>标准框 {groundTruth.length} 个</span>
            </div>
          </Card>

          <div
            className="relative h-[min(62vh,620px)] min-h-[380px] overflow-hidden rounded-card border border-line bg-surface shadow-card"
            data-testid="author-canvas-shell"
          >
            {imageUrl ? (
              <AuthorCanvas
                detections={preview.liveDetections}
                comparison={preview.comparison}
                groundTruth={groundTruth}
                selectedGroundTruthId={selectedGroundTruthId}
                onSelectGroundTruth={setSelectedGroundTruthId}
                onCreateGroundTruth={createGroundTruth}
                onResizeGroundTruth={resizeGroundTruth}
                onBlocked={(message) =>
                  showNotice('error', message, '这一步没有生效，请换个位置再试。')
                }
              />
            ) : (
              <EmptyState
                className="m-auto"
                icon={ImageIcon}
                title="先选择一张照片"
                description="建议使用 data/samples_blurred/ 里已打码的照片。照片只在当前页面内存中使用，不会写入磁盘。"
                action={
                  <Button onClick={() => inputRef.current?.click()} loading={uploading}>
                    <Upload className="size-4" aria-hidden="true" />
                    选择照片
                  </Button>
                }
              />
            )}

            {detecting ? (
              <div
                className="absolute inset-0 z-30 flex items-center justify-center bg-surface/80 backdrop-blur-[1px]"
                data-testid="author-detecting-overlay"
                role="status"
                aria-live="polite"
              >
                <div className="px-6 text-center">
                  <LoaderCircle
                    className="mx-auto size-8 animate-spin text-brand-ink"
                    aria-hidden="true"
                  />
                  <p className="mt-3 text-lg font-semibold text-primary">
                    正在识别…（首次可能需要几秒）
                  </p>
                </div>
              </div>
            ) : null}
          </div>

          <RegionList />

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="min-w-0 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-primary">AI 结果</h2>
                  <p className="mt-1 text-sm text-secondary">
                    真实后端结果。点“采纳为标准框”后仍可拖动四角或四边调整。
                  </p>
                </div>
                <span className="rounded-pill bg-info-soft px-2.5 py-1 text-sm font-medium text-info-ink">
                  {preview.summary.aiCount} 个
                </span>
              </div>

              {detections === null ? (
                <p className="mt-4 rounded-control bg-panel px-3 py-4 text-sm text-secondary">
                  还没有 AI 结果。画好盲道后点上方“运行检测”。
                </p>
              ) : detections.length === 0 ? (
                <p className="mt-4 rounded-control bg-panel px-3 py-4 text-sm leading-relaxed text-secondary">
                  模型没有检出网站展示的 12 类物体。如果图里有锥桶、垃圾桶、施工围挡或石墩，请直接在画布上拖出新标准框。
                </p>
              ) : (
                <ul
                  className="mt-3 max-h-80 space-y-2 overflow-y-auto pr-1"
                  data-testid="author-ai-list"
                >
                  {detections.map((rawDetection) => {
                    const detection =
                      preview.liveDetections.find(
                        (item) => item.id === rawDetection.id,
                      ) ?? rawDetection
                    const adopted = detectionLooksAdopted(
                      detection,
                      groundTruth,
                    )
                    const lowConfidence =
                      detection.confidence < DEFAULT_DISPLAY_THRESHOLD
                    return (
                      <li
                        key={detection.id}
                        data-testid={`author-ai-item-${detection.id}`}
                        className="rounded-control border border-line bg-surface px-3 py-2"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-primary">
                            {detection.label_zh}
                          </span>
                          <span className="text-sm text-muted">
                            {Math.round(detection.confidence * 100)}%
                          </span>
                          <StatusBadge status={detection.status} />
                          {lowConfidence ? (
                            <span className="inline-flex items-center gap-1 rounded-pill bg-review-soft px-2 py-0.5 text-sm text-review-ink">
                              <TriangleAlert
                                className="size-3.5"
                                aria-hidden="true"
                              />
                              低置信度
                            </span>
                          ) : null}
                          <Button
                            variant="secondary"
                            className="ml-auto h-9 px-3"
                            onClick={() => adoptDetection(detection)}
                            disabled={adopted}
                            data-testid={`author-adopt-${detection.id}`}
                          >
                            {adopted ? '已采纳' : '采纳为标准框'}
                          </Button>
                        </div>
                        <p className="mt-1 text-sm text-secondary">
                          框：{detection.box.map((value) => Math.round(value)).join(', ')}
                        </p>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Card>

            <Card className="min-w-0 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-primary">标准答案</h2>
                  <p className="mt-1 text-sm text-secondary">
                    每个框都要选类别、占用情况，备注写判断依据。类别可选 12 个模型认识的白名单类别，以及锥桶、垃圾桶、施工围挡、石墩、其他。
                  </p>
                </div>
                <span className="rounded-pill bg-brand-soft px-2.5 py-1 text-sm font-medium text-brand-ink">
                  {groundTruth.length} 个
                </span>
              </div>
              <div className="mt-3">
                <AuthorGroundTruthPanel
                  groundTruth={groundTruth}
                  selectedId={selectedGroundTruthId}
                  onSelect={setSelectedGroundTruthId}
                  onChange={updateGroundTruth}
                  onDelete={deleteGroundTruth}
                />
              </div>
            </Card>
          </div>
        </section>

        <aside className="min-w-0 space-y-4" aria-label="实时比对预览">
          <Card className="p-4">
            <AuthorPreviewPanel
              preview={preview}
              hasPolygons={polygons.length > 0}
              detectionRan={detections !== null}
              selectedGroundTruthId={selectedGroundTruthId}
              onSelectGroundTruth={setSelectedGroundTruthId}
            />
          </Card>
        </aside>

        <section
          className="grid min-w-0 gap-4 lg:grid-cols-2 xl:col-span-2"
          aria-label="示例信息与导出"
        >
          <Card className="p-4">
            <h2 className="text-lg font-bold text-primary">示例信息</h2>
            <p className="mt-1 text-sm text-secondary">
              导出 JSON 会使用下面的编号。图片要改成同样的名字，例如
              <code className="mx-1 rounded bg-panel px-1.5 py-0.5">{photoFile}</code>。
            </p>

            <div className="mt-3 space-y-3">
              <div>
                <label htmlFor="author-id" className={LABEL_CLASS}>
                  示例编号
                </label>
                <input
                  id="author-id"
                  data-testid="author-id"
                  value={meta.id}
                  onChange={(event) => {
                    idWasAuto.current = false
                    updateMeta('id', event.target.value.trim())
                  }}
                  placeholder="sample-03"
                  className={FIELD_CLASS}
                />
                {idExists ? (
                  <p className="mt-1 text-sm text-review-ink">
                    index.json 里已有这个编号。若是替换旧示例，请覆盖同名文件并更新旧条目；否则请换一个编号。
                  </p>
                ) : (
                  <p className="mt-1 text-sm text-muted">
                    建议使用没有出现过的编号，避免覆盖已有示例。
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="author-title" className={LABEL_CLASS}>
                  标题
                </label>
                <input
                  id="author-title"
                  data-testid="author-title"
                  value={meta.title}
                  maxLength={40}
                  onChange={(event) => updateMeta('title', event.target.value)}
                  placeholder="例如：自行车停在盲道上"
                  className={FIELD_CLASS}
                />
              </div>

              <div>
                <label htmlFor="author-description" className={LABEL_CLASS}>
                  说明
                </label>
                <textarea
                  id="author-description"
                  data-testid="author-description"
                  value={meta.description}
                  rows={3}
                  maxLength={160}
                  onChange={(event) =>
                    updateMeta('description', event.target.value)
                  }
                  placeholder="一句话说清这张图讲什么，例如：AI 正确检出自行车，锥桶需要人工补框。"
                  className={TEXTAREA_CLASS}
                />
              </div>

              <Switch
                checked={meta.featured}
                onChange={(checked) => updateMeta('featured', checked)}
                label="放到首页精选"
                description="首页只显示第一个 featured 示例；不确定时先关闭。"
              />

              <div>
                <label htmlFor="author-error-case" className={LABEL_CLASS}>
                  错误类型（errorCase）
                </label>
                <select
                  id="author-error-case"
                  data-testid="author-error-case"
                  value={meta.errorCase ?? ''}
                  onChange={(event) =>
                    updateMeta(
                      'errorCase',
                      event.target.value
                        ? (event.target.value as AuthorMeta['errorCase'])
                        : null,
                    )
                  }
                  className={FIELD_CLASS}
                >
                  <option value="">没有明显 AI 错误</option>
                  {ERROR_CASE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-sm text-muted">
                  这是给教学页和案例库用的手动标记，不替代右侧自动比对。选择后必须写错误说明。
                </p>
              </div>

              {meta.errorCase !== null ? (
                <div>
                  <label htmlFor="author-error-explanation" className={LABEL_CLASS}>
                    错误说明
                  </label>
                  <textarea
                    id="author-error-explanation"
                    data-testid="author-error-explanation"
                    value={meta.errorExplanation}
                    rows={3}
                    maxLength={300}
                    onChange={(event) =>
                      updateMeta('errorExplanation', event.target.value)
                    }
                    placeholder="用两句话说明 AI 为什么出错，例如：锥桶不在 COCO 80 类里，模型没有这个概念。"
                    className={TEXTAREA_CLASS}
                  />
                </div>
              ) : null}

              <Switch
                checked={meta.placeholder}
                onChange={(checked) => updateMeta('placeholder', checked)}
                label="标记为占位示例"
                description="只是试做、还没换成真实照片时打开；正式示例请关闭。"
              />
            </div>
          </Card>

          <Card className="p-4" data-testid="author-export-card">
            <h2 className="text-lg font-bold text-primary">导出</h2>
            <p className="mt-1 text-sm leading-relaxed text-secondary">
              先检查右侧预览，再导出。导出只下载 JSON，不会自动写入仓库，也不会保存照片。
            </p>

            {exportErrors.length > 0 ? (
              <div
                role="alert"
                className="mt-3 rounded-control border border-suspected/30 bg-suspected-soft px-3 py-2"
                data-testid="author-export-errors"
              >
                <p className="text-sm font-semibold text-suspected-ink">
                  还不能导出：
                </p>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-suspected-ink">
                  {exportErrors.map((error) => (
                    <li key={error}>{error}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            <Button
              className="mt-3 w-full"
              size="lg"
              onClick={handleExport}
              data-testid="author-export"
            >
              <Download className="size-5" aria-hidden="true" />
              导出 {meta.id || 'sample-XX'}.json
            </Button>

            {exportedId ? (
              <div
                className="mt-3 rounded-control border border-clear/30 bg-clear-soft px-3 py-2 text-sm leading-relaxed text-clear-ink"
                data-testid="author-export-success"
              >
                已下载 {exportedId}.json。导出后如果又改了盲道或标准框，请重新导出。接下来：1）把照片改名为 {photoFile}；2）把照片和
                JSON 一起放进 frontend/public/samples/；3）运行 npm run check:content。
              </div>
            ) : null}

            <div className="mt-5 border-t border-line pt-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-primary">index.json 条目</h3>
                  <p className="mt-1 text-sm text-secondary">
                    复制后粘到数组末尾，和前一项之间加英文逗号。
                  </p>
                </div>
                <Button
                  variant="secondary"
                  className="h-9 shrink-0 px-3"
                  onClick={() => void handleCopyIndex()}
                  disabled={!canCopyIndex}
                  data-testid="author-copy-index"
                >
                  <ClipboardCopy className="size-4" aria-hidden="true" />
                  {copyStatus === 'copied' ? '已复制' : '复制条目'}
                </Button>
              </div>
              <textarea
                ref={indexEntryRef}
                readOnly
                aria-label="生成的 index.json 条目"
                data-testid="author-index-entry"
                value={indexText}
                rows={11}
                className="mt-2 w-full resize-y rounded-control border border-line bg-panel px-3 py-2 font-mono text-sm leading-relaxed text-secondary"
              />
              {copyStatus === 'manual' ? (
                <p className="mt-1 text-sm text-info-ink">
                  自动复制失败，文本已选中，请按 Ctrl+C。
                </p>
              ) : null}
            </div>

            <p className="mt-3 text-sm leading-relaxed text-muted">
              草稿图片不会自动下载。请用资源管理器把原照片改名为 {photoFile} 后复制进去。
            </p>
            <p
              className="mt-2 rounded-control bg-panel px-3 py-2 text-sm leading-relaxed text-secondary"
              data-testid="author-exif-hint"
            >
              手机照片如果带 EXIF 方向，请直接复制原文件，不要手工旋转或再保存；本页和内容校验都会按浏览器校正后的 600×800 这类尺寸读取宽高与坐标。
            </p>
          </Card>
        </section>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_IMAGE_TYPES}
        onChange={handleImageInput}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        data-testid="author-image-input"
      />
      <input
        ref={draftInputRef}
        type="file"
        accept="application/json,.json"
        onChange={handleDraftFile}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        data-testid="author-draft-input"
      />

      {notice ? (
        <Toast
          key={notice.id}
          tone={notice.tone}
          title={notice.title}
          onClose={closeNotice}
        >
          {notice.body}
        </Toast>
      ) : null}

      {confirmClear ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-primary/30 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="author-clear-title"
            className="w-full max-w-sm rounded-card border border-line bg-surface p-6 shadow-pop"
          >
            <h2 id="author-clear-title" className="text-lg font-semibold text-primary">
              清除全部盲道区域？
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-secondary">
              这会删除已画的 {polygons.length} 个区域和尚未完成的顶点，照片和标准框会保留。
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="secondary" autoFocus onClick={() => setConfirmClear(false)}>
                取消
              </Button>
              <Button
                onClick={() => {
                  clearPolygons()
                  setConfirmClear(false)
                  showNotice('success', '已清除盲道区域', '照片仍然保留，可以重新绘制。')
                }}
              >
                确认清除
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
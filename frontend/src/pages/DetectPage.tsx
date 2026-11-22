// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2；修改：R2-fix1 2026-11-21；修改：R3A 2026-11-21；修改：R3A-fix1 2026-11-21；修改：R3A-fix2 2026-11-22
import { Image as ImageIcon, Upload } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

import { CanvasToolbar } from '../components/canvas/CanvasToolbar'
import { DetectCanvas } from '../components/canvas/DetectCanvas'
import { RegionList } from '../components/canvas/RegionList'
import {
  Button,
  Card,
  EmptyState,
  Slider,
  Stepper,
  Toast,
  type ToastTone,
} from '../components/ui'
import { ACCEPTED_IMAGE_TYPES, CONF_FLOOR } from '../config/detection'
import { loadImageDimensions, validateImageFile } from '../lib/image'
import { useCaseStore } from '../store/caseStore'

interface Notice {
  id: number
  tone: ToastTone
  title: string
  body?: string
}

function progressFor(imageUrl: string | null, polygonCount: number): number {
  if (!imageUrl) {
    return 0
  }
  return polygonCount > 0 ? 2 : 1
}

export function DetectPage() {
  const imageUrl = useCaseStore((state) => state.imageUrl)
  const imageWidth = useCaseStore((state) => state.imageWidth)
  const imageHeight = useCaseStore((state) => state.imageHeight)
  const imageName = useCaseStore((state) => state.imageName)
  const source = useCaseStore((state) => state.source)
  const polygons = useCaseStore((state) => state.polygons)
  const threshold = useCaseStore((state) => state.threshold)
  const isDrawing = useCaseStore((state) => state.isDrawing)
  const editingPolygonId = useCaseStore((state) => state.editingPolygonId)
  const draftPoints = useCaseStore((state) => state.draftPoints)
  const startDrawing = useCaseStore((state) => state.startDrawing)
  const cancelDrawing = useCaseStore((state) => state.cancelDrawing)
  const finishDrawing = useCaseStore((state) => state.finishDrawing)
  const undo = useCaseStore((state) => state.undo)
  const deletePolygon = useCaseStore((state) => state.deletePolygon)
  const clearPolygons = useCaseStore((state) => state.clearPolygons)
  const setImage = useCaseStore((state) => state.setImage)

  const [notice, setNotice] = useState<Notice | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const dragDepth = useRef(0)
  const uploadSequence = useRef(0)
  const noticeSequence = useRef(0)

  const showNotice = useCallback((tone: ToastTone, title: string, body?: string) => {
    noticeSequence.current += 1
    setNotice({ id: noticeSequence.current, tone, title, body })
  }, [])

  const closeNotice = useCallback(() => setNotice(null), [])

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
          showNotice('error', '无法上传这张图片', validation.message)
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
            imageWidth: dimensions.width,
            imageHeight: dimensions.height,
            imageName: file.name || '未命名图片',
          })
          if (previousUrl?.startsWith('blob:')) {
            URL.revokeObjectURL(previousUrl)
          }
          showNotice('success', '图片已载入', '现在可以点“画盲道”，沿盲道边缘单击加点。')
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

  const handleFileInput = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (file) {
      void uploadFile(file)
    }
  }

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    dragDepth.current = 0
    setDragging(false)
    const file = event.dataTransfer.files?.[0]
    if (file) {
      void uploadFile(file)
    } else {
      showNotice('error', '没有读到图片', '请把 JPG 或 PNG 文件直接拖到画布区域。')
    }
  }

  const handleDragEnter = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    dragDepth.current += 1
    setDragging(true)
  }

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    dragDepth.current = Math.max(0, dragDepth.current - 1)
    if (dragDepth.current === 0) {
      setDragging(false)
    }
  }

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
  }

  const handleDraw = () => {
    if (!imageUrl) {
      showNotice('info', '请先上传图片', '上传后再沿盲道边缘绘制区域。')
      return
    }
    startDrawing()
  }

  const handleFinish = () => {
    const result = finishDrawing()
    if (result === 'too-few') {
      showNotice('error', '至少需要 3 个顶点', '继续在画布上单击加点，或按 Esc 取消这一笔。')
    } else if (result === 'crossing') {
      showNotice('error', '盲道区域的边线不能交叉', '请调整顶点后再完成。')
    } else if (result === 'zero-area') {
      showNotice('error', '盲道区域的面积为 0', '顶点不能全在同一条直线上。')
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

  const handleDeleteSelected = () => {
    if (!editingPolygonId) {
      return
    }
    deletePolygon(editingPolygonId)
    showNotice('success', '已删除选中的盲道区域', '图片仍然保留，可以重新绘制。')
  }

  const handleConfirmClear = () => {
    clearPolygons()
    setConfirmClear(false)
    showNotice('success', '已清除盲道区域', '图片仍然保留，可以重新绘制。')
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
        showNotice('info', '已取消这一笔', '当前顶点已清空，图片和已完成的区域不受影响。')
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [cancelDrawing, confirmClear, isDrawing, showNotice])

  const step = progressFor(imageUrl, polygons.length)
  const stepMessage = !imageUrl
    ? '先上传一张盲道照片，图片会按比例完整显示。'
    : polygons.length === 0
      ? '点“画盲道”，沿盲道边缘依次单击加点。'
      : `已画好 ${polygons.length} 个区域；检测功能将在 R3B 接入。`

  return (
    <div className="flex min-h-0 flex-col lg:h-[calc(100svh-13.5rem)]">
      <header className="mb-4 shrink-0">
        <p className="text-sm font-medium text-brand-ink">应用模式</p>
        <h1 className="mt-1 text-2xl font-bold text-primary">盲道检测</h1>
        <p className="mt-1 text-sm text-secondary">
          上传照片，圈出盲道，为下一步分析 AI 检测结果做准备。
        </p>
      </header>

      <div className="grid min-h-0 flex-1 gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section aria-label="图片画布" className="flex min-h-0 flex-col gap-3">
          <CanvasToolbar
            hasImage={Boolean(imageUrl)}
            uploading={uploading}
            onUploadClick={() => inputRef.current?.click()}
            onDraw={handleDraw}
            onFinish={handleFinish}
            onUndo={handleUndo}
            onDeleteSelected={handleDeleteSelected}
            onClear={() => setConfirmClear(true)}
          />

          <div
            className="relative flex min-h-[320px] flex-1 overflow-hidden rounded-card border border-line bg-surface shadow-card lg:min-h-[12rem]"
            data-testid="canvas-dropzone"
            onDrop={handleDrop}
            onDragEnter={handleDragEnter}
            onDragLeave={handleDragLeave}
            onDragOver={handleDragOver}
          >
            {imageUrl ? (
              <DetectCanvas
                onBlocked={(message) =>
                  showNotice('error', message, '这一步没有生效，请换一个位置再试。')
                }
              />
            ) : (
              <EmptyState
                className="m-auto"
                icon={ImageIcon}
                title="还没有图片"
                description="把 JPG 或 PNG 照片拖到这里，或点下面的按钮上传。单张不超过 10MB。"
                action={
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <Button
                      onClick={() => inputRef.current?.click()}
                      loading={uploading}
                      disabled={uploading}
                    >
                      <Upload className="size-4" aria-hidden="true" />
                      上传图片
                    </Button>
                    <div className="flex items-center gap-2">
                      <Button variant="secondary" disabled title="R4A 提供">
                        选择示例
                      </Button>
                      <span className="text-sm text-muted">R4A 提供</span>
                    </div>
                  </div>
                }
              />
            )}

            {dragging && (
              <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center border-2 border-dashed border-brand bg-brand-soft/90">
                <div className="text-center">
                  <Upload className="mx-auto size-7 text-brand-ink" aria-hidden="true" />
                  <p className="mt-2 text-lg font-semibold text-brand-ink">松开鼠标上传图片</p>
                  <p className="text-sm text-secondary">支持 JPG、PNG，单张不超过 10MB</p>
                </div>
              </div>
            )}
          </div>

          <RegionList />
        </section>

        <aside
          aria-label="检测操作面板"
          className="min-h-0 space-y-4 lg:overflow-y-auto lg:overscroll-contain lg:pr-1"
        >
          <Card>
            <h2 className="text-sm font-semibold text-primary">操作步骤</h2>
            <Stepper className="mt-4" steps={['图片', '盲道', '检测']} current={step} />
            <p className="mt-4 text-sm leading-relaxed text-secondary">{stepMessage}</p>
            <Button
              className="mt-4 w-full"
              size="lg"
              disabled
              title="R3B 提供"
              data-testid="start-detect"
            >
              开始检测
            </Button>
            <p className="mt-2 text-center text-sm text-muted">检测功能将在 R3B 提供</p>
          </Card>

          <Card>
            <h2 className="text-sm font-semibold text-primary">当前案例</h2>
            {imageUrl ? (
              <dl className="mt-3 space-y-2 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <dt className="shrink-0 text-secondary">来源</dt>
                  <dd className="text-right font-medium text-primary">
                    {source === 'sample' ? '预设示例' : '本地上传'}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="shrink-0 text-secondary">图片</dt>
                  <dd className="min-w-0 text-right font-medium break-all text-primary">
                    {imageName}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="shrink-0 text-secondary">原图尺寸</dt>
                  <dd className="text-right font-medium text-primary">
                    {imageWidth} × {imageHeight}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="shrink-0 text-secondary">盲道区域</dt>
                  <dd className="text-right font-medium text-primary" data-testid="polygon-count">
                    {polygons.length} 个
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="mt-3 text-sm leading-relaxed text-secondary">
                还没有图片。上传后，这里会显示文件名、原图尺寸和已画的盲道区域数量。
              </p>
            )}
          </Card>

          <Card>
            <Slider
              label="显示置信度阈值"
              value={threshold}
              min={CONF_FLOOR}
              max={0.95}
              step={0.01}
              disabled
              help="滑块只筛选同一次推理的结果，不会重新运行模型；本次没检出的物体，调低阈值也不会出现。"
            />
            <p className="mt-2 text-sm text-muted">R3B 接入检测后可调，本轮保留默认值 0.25。</p>
          </Card>
        </aside>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_IMAGE_TYPES}
        onChange={handleFileInput}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
      />

      {notice && (
        <Toast
          key={notice.id}
          tone={notice.tone}
          title={notice.title}
          onClose={closeNotice}
        >
          {notice.body}
        </Toast>
      )}

      {confirmClear && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-primary/30 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="clear-polygons-title"
            className="w-full max-w-sm rounded-card border border-line bg-surface p-6 shadow-pop"
          >
            <h2 id="clear-polygons-title" className="text-lg font-semibold text-primary">
              清除全部盲道区域？
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-secondary">
              这会删除已画的 {polygons.length} 个区域和尚未完成的顶点，图片会保留。
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="secondary" autoFocus onClick={() => setConfirmClear(false)}>
                取消
              </Button>
              <Button onClick={handleConfirmClear}>确认清除</Button>
            </div>
          </div>
        </div>
      )}

      <span className="sr-only" aria-live="polite">
        {isDrawing ? `正在绘制盲道，已有 ${draftPoints.length} 个顶点` : ''}
      </span>
    </div>
  )
}

// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2；修改：R2-fix1 2026-11-21；修改：R3A 2026-11-21；修改：R3A-fix1 2026-11-21；修改：R3A-fix2 2026-11-22；修改：R3B 2026-11-22；修改：R3B-fix1 2026-11-22
import { Image as ImageIcon, LoaderCircle, Upload } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

import { CanvasToolbar } from '../components/canvas/CanvasToolbar'
import { DetectCanvas } from '../components/canvas/DetectCanvas'
import { RegionList } from '../components/canvas/RegionList'
import { ResultPanel } from '../components/results/ResultPanel'
import {
  Button,
  Card,
  EmptyState,
  Stepper,
  Toast,
  type ToastTone,
} from '../components/ui'
import { ACCEPTED_IMAGE_TYPES } from '../config/detection'
import {
  DetectApiError,
  polygonsForRequest,
  requestDetection,
} from '../lib/detectApi'
import {
  loadImageDimensions,
  orientationLogMessage,
  orientationMatches,
  validateImageFile,
} from '../lib/image'
import { useCaseStore } from '../store/caseStore'

interface Notice {
  id: number
  tone: ToastTone
  title: string
  body?: string
}

function progressFor(
  imageUrl: string | null,
  polygonCount: number,
  hasDetection: boolean,
): number {
  if (!imageUrl) {
    return 0
  }
  return polygonCount > 0 || hasDetection ? 2 : 1
}

export function DetectPage() {
  const imageUrl = useCaseStore((state) => state.imageUrl)
  const imageFile = useCaseStore((state) => state.imageFile)
  const imageWidth = useCaseStore((state) => state.imageWidth)
  const imageHeight = useCaseStore((state) => state.imageHeight)
  const imageName = useCaseStore((state) => state.imageName)
  const source = useCaseStore((state) => state.source)
  const polygons = useCaseStore((state) => state.polygons)
  const detections = useCaseStore((state) => state.detections)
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
  const setDetections = useCaseStore((state) => state.setDetections)

  const [notice, setNotice] = useState<Notice | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const [confirmUnlabeledDetect, setConfirmUnlabeledDetect] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [detecting, setDetecting] = useState(false)
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const asideRef = useRef<HTMLElement>(null)
  const resultRef = useRef<HTMLDivElement>(null)
  const dragDepth = useRef(0)
  const uploadSequence = useRef(0)
  const detectionSequence = useRef(0)
  const noticeSequence = useRef(0)
  const hadDetection = useRef(detections !== null)

  const showNotice = useCallback((tone: ToastTone, title: string, body?: string) => {
    noticeSequence.current += 1
    setNotice({ id: noticeSequence.current, tone, title, body })
  }, [])

  const closeNotice = useCallback(() => setNotice(null), [])

  const uploadFile = useCallback(
    async (file: File) => {
      uploadSequence.current += 1
      detectionSequence.current += 1
      const sequence = uploadSequence.current
      setUploading(true)
      setDetecting(false)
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
            imageFile: file,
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

  const runDetection = useCallback(async () => {
    const snapshot = useCaseStore.getState()
    if (!snapshot.imageUrl || !snapshot.imageFile) {
      showNotice('error', '找不到原始图片', '请重新上传一张 JPG 或 PNG 图片再试。')
      return
    }

    detectionSequence.current += 1
    const sequence = detectionSequence.current
    const targetImageUrl = snapshot.imageUrl
    setDetecting(true)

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
      showNotice(
        'success',
        `检测完成，共 ${result.detections.length} 个结果`,
        result.detections.length > 0
          ? '可拖动阈值筛选；点击列表项可以查看判断依据。'
          : '没有找到本网站显示的 12 类物体，可以换一张照片再试。',
      )

      // 浏览器 naturalWidth/naturalHeight 与后端 EXIF 校正后的尺寸对账；
      // 不一致通常说明图片方向在某一端没有被正确处理，检测框会错位。
      try {
        const browserSize = await loadImageDimensions(targetImageUrl)
        if (
          sequence !== detectionSequence.current ||
          useCaseStore.getState().imageUrl !== targetImageUrl
        ) {
          return
        }
        console.info(orientationLogMessage(browserSize, result.image))
        if (!orientationMatches(browserSize, result.image)) {
          showNotice(
            'error',
            '图片方向可能有误',
            `浏览器显示 ${browserSize.width}×${browserSize.height}，后端返回 ${result.image.width}×${result.image.height}。检测框可能错位，请换一张照片再试。`,
          )
        }
      } catch {
        console.warn('[PathLab] 图片方向检查：无法再次读取图片尺寸。')
      }
    } catch (error) {
      if (sequence !== detectionSequence.current) {
        return
      }
      if (error instanceof DetectApiError) {
        showNotice('error', error.title, error.message)
      } else {
        console.error('[PathLab] 检测失败', error)
        showNotice('error', '检测失败', '检测服务处理请求时出错，请稍后重试。')
      }
    } finally {
      if (sequence === detectionSequence.current) {
        setDetecting(false)
      }
    }
  }, [setDetections, showNotice])

  const handleStartDetect = () => {
    if (!imageUrl || detecting) {
      return
    }
    if (polygons.length === 0) {
      setConfirmUnlabeledDetect(true)
      return
    }
    void runDetection()
  }

  const handleConfirmUnlabeledDetect = () => {
    setConfirmUnlabeledDetect(false)
    void runDetection()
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
      if (confirmUnlabeledDetect) {
        setConfirmUnlabeledDetect(false)
        return
      }
      if (isDrawing) {
        cancelDrawing()
        showNotice('info', '已取消这一笔', '当前顶点已清空，图片和已完成的区域不受影响。')
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [
    cancelDrawing,
    confirmClear,
    confirmUnlabeledDetect,
    isDrawing,
    showNotice,
  ])

  const step = progressFor(imageUrl, polygons.length, detections !== null)
  const stepMessage = !imageUrl
    ? '先上传一张盲道照片。'
    : detecting
      ? '正在识别，请稍候。'
      : detections !== null
        ? `检测完成，共 ${detections.length} 个结果，可在下方按阈值筛选。`
        : polygons.length === 0
          ? '还没画盲道也可以检测，但所有目标会显示为未判定。'
          : `已画好 ${polygons.length} 个区域，可以开始检测。`

  // 检测完成后把右侧面板滚到结果区，1366×768 下不用再找列表；
  // 这里只改面板自己的滚动位置，画布不跟着动。
  useEffect(() => {
    const previous = hadDetection.current
    hadDetection.current = detections !== null
    if (detections === null || previous) {
      return
    }
    const aside = asideRef.current
    const result = resultRef.current
    if (!aside || !result) {
      return
    }
    const offset =
      aside.scrollTop + result.getBoundingClientRect().top - aside.getBoundingClientRect().top
    aside.scrollTo({ top: offset, behavior: 'smooth' })
  }, [detections])

  return (
    <div className="flex min-h-0 flex-col lg:h-[calc(100svh-13.5rem)]">
      <header className="mb-3 flex shrink-0 flex-wrap items-baseline gap-x-3 gap-y-1">
        <p className="text-sm font-medium text-brand-ink">应用模式</p>
        <h1 className="text-2xl font-bold text-primary">盲道检测</h1>
        <p className="text-sm text-secondary">
          上传照片，圈出盲道，再查看每个目标的状态和依据。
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

            {detecting && (
              <div
                className="absolute inset-0 z-30 flex items-center justify-center bg-surface/80 backdrop-blur-[1px]"
                data-testid="detecting-overlay"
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
          ref={asideRef}
          aria-label="检测操作面板"
          className="min-h-0 space-y-3 lg:overflow-y-auto lg:overscroll-contain lg:pr-1"
        >
          <Card className="p-4">
            <Stepper steps={['图片', '盲道', '检测']} current={step} />
            <p className="mt-3 text-sm leading-relaxed text-secondary">{stepMessage}</p>
            <Button
              className="mt-3 w-full"
              size="lg"
              loading={detecting}
              disabled={!imageUrl || !imageFile || detecting || uploading}
              onClick={handleStartDetect}
              data-testid="start-detect"
            >
              {detecting ? '正在识别…' : '开始检测'}
            </Button>
          </Card>

          <div ref={resultRef}>
            <ResultPanel />
          </div>

          <Card className="p-4">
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

      {confirmUnlabeledDetect && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-primary/30 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="unlabeled-detect-title"
            aria-describedby="unlabeled-detect-description"
            className="w-full max-w-md rounded-card border border-line bg-surface p-6 shadow-pop"
          >
            <h2 id="unlabeled-detect-title" className="text-lg font-semibold text-primary">
              直接检测？
            </h2>
            <p
              id="unlabeled-detect-description"
              className="mt-2 text-sm leading-relaxed text-secondary"
              data-testid="unlabeled-detect-message"
            >
              还没有标注盲道，所有目标会显示为未判定。仍然检测？
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="secondary" autoFocus onClick={() => setConfirmUnlabeledDetect(false)}>
                取消
              </Button>
              <Button onClick={handleConfirmUnlabeledDetect}>仍然检测</Button>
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

// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R3A；修改：R3A-fix1 2026-11-21；修改：R4A 2026-11-22；修改：R5A 2026-11-24
import { Check, CircleX, Images, Pencil, Trash2, Undo2, Upload } from 'lucide-react'

import { Button, Card, Switch } from '../ui'
import { useCaseStore } from '../../store/caseStore'
import type { PolygonLayer } from '../../store/caseStore'

interface CanvasToolbarProps {
  hasImage: boolean
  uploading: boolean
  onUploadClick: () => void
  onSelectSample: () => void
  onDraw: () => void
  onFinish: () => void
  onUndo: () => void
  onDeleteSelected: () => void
  onClear: () => void
}

const LAYERS: Array<{ key: PolygonLayer; label: string }> = [
  { key: 'image', label: '原图' },
  { key: 'blindPath', label: '盲道区域' },
  { key: 'detectionBoxes', label: '检测框' },
  { key: 'analysisMarkers', label: '分析标记' },
]

export function CanvasToolbar({
  hasImage,
  uploading,
  onUploadClick,
  onSelectSample,
  onDraw,
  onFinish,
  onUndo,
  onDeleteSelected,
  onClear,
}: CanvasToolbarProps) {
  const isDrawing = useCaseStore((state) => state.isDrawing)
  const draftPoints = useCaseStore((state) => state.draftPoints)
  const polygons = useCaseStore((state) => state.polygons)
  const editingPolygonId = useCaseStore((state) => state.editingPolygonId)
  const layers = useCaseStore((state) => state.layers)
  const setLayer = useCaseStore((state) => state.setLayer)
  const sample = useCaseStore((state) => state.sample)
  const showAiErrors = useCaseStore((state) => state.showAiErrors)
  const setShowAiErrors = useCaseStore((state) => state.setShowAiErrors)

  const canUndo = draftPoints.length > 0 || polygons.length > 0
  const canFinish = isDrawing && draftPoints.length >= 3

  return (
    <Card padded={false} className="shrink-0 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="secondary"
          size="md"
          onClick={onUploadClick}
          loading={uploading}
          disabled={uploading}
        >
          <Upload className="size-4" aria-hidden="true" />
          上传图片
        </Button>
        <Button
          variant="secondary"
          size="md"
          onClick={onSelectSample}
          disabled={uploading}
          data-testid="open-sample-gallery"
        >
          <Images className="size-4" aria-hidden="true" />
          选择示例
        </Button>

        <span className="mx-1 hidden h-6 w-px bg-line sm:block" aria-hidden="true" />

        <Button
          variant="secondary"
          size="md"
          onClick={onDraw}
          disabled={!hasImage || isDrawing}
          aria-pressed={isDrawing}
        >
          <Pencil className="size-4" aria-hidden="true" />
          {isDrawing ? '绘制中' : '画盲道'}
        </Button>
        <Button
          variant="secondary"
          size="md"
          onClick={onFinish}
          disabled={!canFinish}
          title={!canFinish ? '至少需要 3 个顶点' : undefined}
        >
          <Check className="size-4" aria-hidden="true" />
          完成
        </Button>
        <Button variant="text" size="md" onClick={onUndo} disabled={!canUndo}>
          <Undo2 className="size-4" aria-hidden="true" />
          撤销
        </Button>
        <Button
          variant="text"
          size="md"
          onClick={onDeleteSelected}
          disabled={!editingPolygonId}
          aria-label="删除选中"
          title="删除选中的盲道区域"
        >
          <CircleX className="size-4" aria-hidden="true" />
          删除
        </Button>
        <Button
          variant="text"
          size="md"
          onClick={onClear}
          disabled={polygons.length === 0 && draftPoints.length === 0}
        >
          <Trash2 className="size-4" aria-hidden="true" />
          清除
        </Button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-3">
        <span className="text-sm font-medium text-muted">图层</span>
        {LAYERS.map((layer) => (
          <Switch
            key={layer.key}
            checked={layers[layer.key]}
            onChange={(checked) => setLayer(layer.key, checked)}
            label={layer.label}
            disabled={!hasImage}
          />
        ))}
        {sample ? (
          <Switch
            checked={showAiErrors}
            onChange={setShowAiErrors}
            label="显示 AI 的错误"
          />
        ) : null}
      </div>
    </Card>
  )
}
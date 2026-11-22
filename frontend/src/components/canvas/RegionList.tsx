// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R3A；修改：R3A-fix1 2026-11-21；修改：R3A-fix2 2026-11-22；修改：R4A 2026-11-22
import { cn } from '../../lib/cn'
import { useCaseStore } from '../../store/caseStore'

function boundsOf(points: ReadonlyArray<{ x: number; y: number }>): string {
  const xs = points.map((point) => point.x)
  const ys = points.map((point) => point.y)
  const round = (value: number) => Math.round(value * 10) / 10
  return [round(Math.min(...xs)), round(Math.min(...ys)), round(Math.max(...xs)), round(Math.max(...ys))].join(',')
}

/**
 * 已画盲道区域的键盘入口：画布上的图形本身不能由键盘选中。
 * 这里给每个区域一个可 Tab 的按钮，Enter/Space 等同于点击画布上的区域。
 * 区域多时列表在自身范围内滚动（最多两行高度），不会顶出画布可用高度、也不会被固定页脚盖住。
 */
export function RegionList() {
  const polygons = useCaseStore((state) => state.polygons)
  const editingPolygonId = useCaseStore((state) => state.editingPolygonId)
  const setEditingPolygon = useCaseStore((state) => state.setEditingPolygon)

  if (polygons.length === 0) {
    return null
  }

  return (
    <div
      className="flex max-h-24 shrink-0 flex-wrap items-center gap-2 overflow-y-auto pr-1"
      role="group"
      aria-label={`已画的盲道区域，共 ${polygons.length} 个`}
      data-testid="region-list"
      title={polygons.length > 10 ? '区域较多，可在本列表内上下滚动' : undefined}
    >
      <span className="text-sm font-medium text-muted">已画区域 {polygons.length} 个</span>
      {polygons.map((polygon, index) => {
        const selected = polygon.id === editingPolygonId
        return (
          <button
            key={polygon.id}
            type="button"
            aria-pressed={selected}
            aria-label={`选择盲道区域 ${index + 1}，${polygon.points.length} 个顶点`}
            data-testid={`region-chip-${index + 1}`}
            data-vertex-count={polygon.points.length}
            data-bounds={boundsOf(polygon.points)}
            onClick={() => setEditingPolygon(selected ? null : polygon.id)}
            onFocus={(event) => {
              // 键盘 Tab 到被滚出视野的按钮时，把它完整滚进列表可见范围
              event.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' })
            }}
            className={cn(
              'inline-flex min-h-10 items-center gap-2 rounded-control border px-4 text-sm transition-colors duration-150',
              selected
                ? 'border-brand bg-brand-soft font-semibold text-brand-ink'
                : 'border-line bg-surface text-secondary hover:bg-surface-hover hover:text-primary',
            )}
          >
            区域 {index + 1}
            <span className="text-sm text-muted">{polygon.points.length} 个顶点</span>
          </button>
        )
      })}
    </div>
  )
}
// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R3A；修改：R3A-fix1 2026-11-21
import { cn } from '../../lib/cn'
import { useCaseStore } from '../../store/caseStore'

/**
 * 已画盲道区域的键盘入口：画布本身是 role="img"，不能让键盘选中某个区域。
 * 这里给每个区域一个可 Tab 的按钮，Enter/Space 等同于点击画布上的区域。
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
      className="flex flex-wrap items-center gap-2"
      role="group"
      aria-label="已画的盲道区域"
      data-testid="region-list"
    >
      <span className="text-sm font-medium text-muted">已画区域</span>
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
            onClick={() => setEditingPolygon(selected ? null : polygon.id)}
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
// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R3A；修改：R3A-fix1 2026-11-21；修改：R3A-fix2 2026-11-22；修改：R4A 2026-11-22；修改：R7 2026-11-28
import { useEffect, useRef, useState } from 'react'

import { clampPoint } from '../../lib/geometry'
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
 * 这里给每个区域一个可 Tab 的按钮，Enter/Space 等同于点击画布上的区域；
 * 选中区域后，同一行里会出现“键盘微调”顶点按钮：方向键移动 1 像素，Shift + 方向键移动 10 像素。
 * 区域多时列表在自身范围内滚动（最多两行高度），不会顶出画布可用高度、也不会被固定页脚盖住。
 */
export function RegionList() {
  const polygons = useCaseStore((state) => state.polygons)
  const editingPolygonId = useCaseStore((state) => state.editingPolygonId)
  const imageWidth = useCaseStore((state) => state.imageWidth)
  const imageHeight = useCaseStore((state) => state.imageHeight)
  const isDrawing = useCaseStore((state) => state.isDrawing)
  const setEditingPolygon = useCaseStore((state) => state.setEditingPolygon)
  const moveVertex = useCaseStore((state) => state.moveVertex)
  const [message, setMessage] = useState('')
  const messageTimer = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (messageTimer.current !== null) {
        window.clearTimeout(messageTimer.current)
      }
    }
  }, [])

  if (polygons.length === 0) {
    return null
  }

  const selected = polygons.find((polygon) => polygon.id === editingPolygonId)

  const announce = (text: string) => {
    setMessage(text)
    if (messageTimer.current !== null) {
      window.clearTimeout(messageTimer.current)
    }
    messageTimer.current = window.setTimeout(() => setMessage(''), 4000)
  }

  const nudge = (index: number, dx: number, dy: number) => {
    const point = selected?.points[index]
    if (!selected || !point) {
      return
    }
    const next = clampPoint(
      { x: point.x + dx, y: point.y + dy },
      imageWidth,
      imageHeight,
    )
    const result = moveVertex(selected.id, index, next)
    if (result === 'ok') {
      announce(`顶点 ${index + 1} 移到 (${Math.round(next.x)}, ${Math.round(next.y)})`)
      return
    }
    if (result === 'crossing') {
      announce('这次移动会让盲道区域的边线交叉，已保持原位')
    } else if (result === 'zero-area') {
      announce('这次移动会让盲道区域的面积变成 0，已保持原位')
    }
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
        const isSelected = polygon.id === editingPolygonId
        return (
          <button
            key={polygon.id}
            type="button"
            aria-pressed={isSelected}
            aria-label={`选择盲道区域 ${index + 1}，${polygon.points.length} 个顶点`}
            data-testid={`region-chip-${index + 1}`}
            data-vertex-count={polygon.points.length}
            data-bounds={boundsOf(polygon.points)}
            onClick={() => setEditingPolygon(isSelected ? null : polygon.id)}
            onFocus={(event) => {
              // 键盘 Tab 到被滚出视野的按钮时，把它完整滚进列表可见范围
              event.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' })
            }}
            className={cn(
              'inline-flex min-h-10 items-center gap-2 rounded-control border px-4 text-sm transition-colors duration-150',
              isSelected
                ? 'border-brand bg-brand-soft font-semibold text-brand-ink'
                : 'border-line bg-surface text-secondary hover:bg-surface-hover hover:text-primary',
            )}
          >
            区域 {index + 1}
            <span className="text-sm text-muted">{polygon.points.length} 个顶点</span>
          </button>
        )
      })}

      {selected && !isDrawing ? (
        <>
          <span className="text-sm font-medium text-muted" aria-hidden="true">
            键盘微调：
          </span>
          {selected.points.map((point, index) => (
            <button
              key={`${selected.id}-keyboard-vertex-${index}`}
              type="button"
              data-testid={`vertex-keyboard-${index + 1}`}
              data-x={Math.round(point.x)}
              data-y={Math.round(point.y)}
              aria-label={`微调区域顶点 ${index + 1}，当前坐标 ${Math.round(point.x)}, ${Math.round(point.y)}；方向键移动 1 像素，Shift 加方向键移动 10 像素`}
              title="方向键微调，Shift + 方向键一次移动 10 像素"
              onFocus={(event) => {
                event.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' })
              }}
              onKeyDown={(event) => {
                const step = event.shiftKey ? 10 : 1
                const moves: Record<string, [number, number]> = {
                  ArrowLeft: [-step, 0],
                  ArrowRight: [step, 0],
                  ArrowUp: [0, -step],
                  ArrowDown: [0, step],
                }
                const move = moves[event.key]
                if (!move) {
                  return
                }
                event.preventDefault()
                nudge(index, move[0], move[1])
              }}
              className="inline-flex min-h-8 items-center rounded-control border border-dashed border-line bg-surface px-2 text-sm text-secondary hover:bg-surface-hover hover:text-primary"
            >
              顶点 {index + 1}
            </button>
          ))}
        </>
      ) : null}

      <span className="sr-only" aria-live="polite">
        {message}
      </span>
      {message ? (
        <span className="text-sm text-muted" data-testid="vertex-nudge-message">
          {message}
        </span>
      ) : null}
    </div>
  )
}
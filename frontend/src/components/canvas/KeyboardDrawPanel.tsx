// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R7-fix1
/**
 * 画盲道的键盘入口（R7-03）。画布上的加点只能点鼠标，键盘用户原本连第一个点都加不了；
 * 这里给一块可以用键盘完全操作的面板：方向键移动光标（原图像素坐标），回车加一个顶点，
 * “完成区域”结束这一笔。越界自动夹回图片内，和鼠标加点一样做边线自交检查。
 */
import { Keyboard, Move, Plus, Square } from 'lucide-react'
import { useState } from 'react'

import { newEdgeCrossesPolyline, type Point } from '../../lib/geometry'
import { useCaseStore } from '../../store/caseStore'
import { Button } from '../ui'

const STEP_PX = 10
const FAST_STEP_PX = 50

export function KeyboardDrawPanel() {
  const isDrawing = useCaseStore((state) => state.isDrawing)
  const imageUrl = useCaseStore((state) => state.imageUrl)
  const imageWidth = useCaseStore((state) => state.imageWidth)
  const imageHeight = useCaseStore((state) => state.imageHeight)
  const draftPoints = useCaseStore((state) => state.draftPoints)
  const addDraftPoint = useCaseStore((state) => state.addDraftPoint)
  const finishDrawing = useCaseStore((state) => state.finishDrawing)
  const cancelDrawing = useCaseStore((state) => state.cancelDrawing)

  // 父组件只在“正在画盲道”时挂载本面板，所以初始光标直接从图片中心开始。
  const [cursor, setCursor] = useState<Point>(() => ({
    x: Math.round(imageWidth / 2),
    y: Math.round(imageHeight / 2),
  }))
  const [message, setMessage] = useState('')

  if (!isDrawing || !imageUrl) {
    return null
  }

  const clamp = (value: number, max: number) =>
    Math.min(Math.max(Math.round(value), 0), Math.round(max))

  const move = (dx: number, dy: number, fast: boolean) => {
    const step = fast ? FAST_STEP_PX : STEP_PX
    setCursor((previous) => ({
      x: clamp(previous.x + dx * step, imageWidth),
      y: clamp(previous.y + dy * step, imageHeight),
    }))
  }

  const addPoint = () => {
    const candidate = [...draftPoints, { ...cursor }]
    if (newEdgeCrossesPolyline(candidate)) {
      setMessage('盲道区域的边线不能交叉，换个位置再加顶点。')
      return
    }
    addDraftPoint({ ...cursor })
    setMessage(
      `已加第 ${draftPoints.length + 1} 个顶点（${Math.round(cursor.x)}, ${Math.round(cursor.y)}）`,
    )
  }

  const finish = () => {
    const result = finishDrawing()
    if (result === 'too-few') {
      setMessage('至少需要 3 个顶点，继续加顶点再完成。')
    } else if (result === 'crossing') {
      setMessage('盲道区域的边线不能交叉，请调整顶点后再完成。')
    } else if (result === 'zero-area') {
      setMessage('盲道区域的面积为 0，请换几个位置再加点。')
    } else if (result === 'created') {
      setMessage('盲道区域已添加，可以用 Tab 选中顶点再用方向键微调。')
    }
  }

  return (
    <section
      className="shrink-0 rounded-control border border-line bg-surface px-3 py-2"
      aria-label="键盘标注盲道"
      data-testid="keyboard-draw-panel"
      onKeyDown={(event) => {
        if (event.altKey || event.ctrlKey || event.metaKey) {
          return
        }
        const moves: Record<string, [number, number]> = {
          ArrowLeft: [-1, 0],
          ArrowRight: [1, 0],
          ArrowUp: [0, -1],
          ArrowDown: [0, 1],
        }
        const direction = moves[event.key]
        if (direction) {
          event.preventDefault()
          move(direction[0], direction[1], event.shiftKey)
          return
        }
        if (event.key === 'Enter' && event.target === event.currentTarget) {
          event.preventDefault()
          addPoint()
          return
        }
        if (event.key === 'Escape') {
          event.preventDefault()
          cancelDrawing()
          setMessage('已取消这一笔。')
        }
      }}
      tabIndex={0}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-secondary">
          <Keyboard className="size-4 shrink-0 text-brand-ink" aria-hidden="true" />
          键盘加点
        </span>
        <span
          className="inline-flex items-center gap-1 text-sm text-primary"
          data-testid="keyboard-draw-cursor"
        >
          <Move className="size-3.5 text-muted" aria-hidden="true" />
          光标 ({Math.round(cursor.x)}, {Math.round(cursor.y)}) · 已加 {draftPoints.length} 个顶点
        </span>
        <span className="flex items-center gap-1">
          <button
            type="button"
            aria-label="光标向左移动 10 像素"
            data-testid="keyboard-draw-left"
            onClick={() => move(-1, 0, false)}
            className="size-8 rounded-control border border-line bg-surface text-sm text-secondary hover:bg-surface-hover hover:text-primary"
          >
            ←
          </button>
          <button
            type="button"
            aria-label="光标向上移动 10 像素"
            data-testid="keyboard-draw-up"
            onClick={() => move(0, -1, false)}
            className="size-8 rounded-control border border-line bg-surface text-sm text-secondary hover:bg-surface-hover hover:text-primary"
          >
            ↑
          </button>
          <button
            type="button"
            aria-label="光标向下移动 10 像素"
            data-testid="keyboard-draw-down"
            onClick={() => move(0, 1, false)}
            className="size-8 rounded-control border border-line bg-surface text-sm text-secondary hover:bg-surface-hover hover:text-primary"
          >
            ↓
          </button>
          <button
            type="button"
            aria-label="光标向右移动 10 像素"
            data-testid="keyboard-draw-right"
            onClick={() => move(1, 0, false)}
            className="size-8 rounded-control border border-line bg-surface text-sm text-secondary hover:bg-surface-hover hover:text-primary"
          >
            →
          </button>
        </span>
        <Button size="md" variant="secondary" onClick={addPoint} data-testid="keyboard-draw-add">
          <Plus className="size-4" aria-hidden="true" />
          加顶点
        </Button>
        <Button
          size="md"
          onClick={finish}
          disabled={draftPoints.length < 3}
          title={draftPoints.length < 3 ? '至少需要 3 个顶点' : undefined}
          data-testid="keyboard-draw-finish"
        >
          <Square className="size-4" aria-hidden="true" />
          完成区域
        </Button>
      </div>
      <p className="mt-1 text-sm text-muted">
        方向键移动 10 像素（按住 Shift 一次 50 像素），回车加顶点，Esc 取消。
      </p>
      <p className="sr-only" aria-live="polite">
        {message}
      </p>
      {message ? (
        <p className="mt-1 text-sm text-secondary" data-testid="keyboard-draw-message">
          {message}
        </p>
      ) : null}
    </section>
  )
}
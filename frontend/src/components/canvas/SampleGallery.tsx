// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-22，R4A；修改：R7 2026-11-28
import { CircleAlert, Image as ImageIcon, LoaderCircle, Star, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import type { SampleIndexEntry } from '../../content/schema'
import { loadSampleIndex, sampleImageSrc } from '../../lib/samples'
import { Button, DemoTag } from '../ui'

interface SampleGalleryProps {
  open: boolean
  onClose: () => void
  onSelect: (sampleId: string) => Promise<void>
}

export function SampleGallery({ open, onClose, onSelect }: SampleGalleryProps) {
  const [entries, setEntries] = useState<SampleIndexEntry[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // 单个示例的 JSON 损坏时只标记这一张，其它示例照常可选。
  const [brokenIds, setBrokenIds] = useState<string[]>([])
  const [selectingId, setSelectingId] = useState<string | null>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  // 每次重新打开画廊都清掉上一次的“数据有误”标记；在渲染阶段比较 props，
  // 避免在 effect 里同步 setState 触发级联渲染。
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setBrokenIds([])
      setError(null)
    }
  }

  useEffect(() => {
    if (!open) {
      return
    }
    let active = true
    loadSampleIndex()
      .then((items) => {
        if (active) {
          setEntries(items)
          setError(null)
        }
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(reason instanceof Error ? reason.message : '示例列表加载失败。')
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false)
        }
      })
    return () => {
      active = false
    }
  }, [open])

  useEffect(() => {
    if (!open) {
      return
    }
    closeRef.current?.focus()
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !selectingId) {
        onClose()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose, open, selectingId])

  if (!open) {
    return null
  }

  const choose = async (sampleId: string) => {
    if (selectingId) {
      return
    }
    setSelectingId(sampleId)
    setError(null)
    try {
      await onSelect(sampleId)
      setBrokenIds((previous) => previous.filter((id) => id !== sampleId))
    } catch (reason) {
      // 只有这一张示例的数据有问题；把它标成“数据有误”，其余示例保持可用。
      setBrokenIds((previous) =>
        previous.includes(sampleId) ? previous : [...previous, sampleId],
      )
      setError(
        reason instanceof Error
          ? `示例数据有误：${reason.message}`
          : '这个示例的数据有误，请换一张示例。',
      )
    } finally {
      setSelectingId(null)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-primary/35 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !selectingId) {
          onClose()
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sample-gallery-title"
        aria-describedby="sample-gallery-description"
        className="flex max-h-[88svh] w-full max-w-3xl flex-col overflow-hidden rounded-card border border-line bg-surface shadow-pop"
        data-testid="sample-gallery"
      >
        <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
          <div>
            <h2 id="sample-gallery-title" className="text-xl font-bold text-primary">
              选择示例
            </h2>
            <p
              id="sample-gallery-description"
              className="mt-1 text-sm leading-relaxed text-secondary"
            >
              图片、盲道、检测结果和标准答案都已保存，不连接后端也能使用。
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            disabled={Boolean(selectingId)}
            aria-label="关闭示例画廊"
            className="rounded-control p-2 text-secondary transition-colors hover:bg-panel hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="flex items-center justify-center gap-3 py-16 text-secondary">
              <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
              <span>正在读取示例…</span>
            </div>
          ) : error && entries.length === 0 ? (
            <div className="rounded-control border border-line bg-panel px-4 py-8 text-center">
              <p className="font-semibold text-primary">示例暂时打不开</p>
              <p className="mt-2 text-sm leading-relaxed text-secondary">{error}</p>
              <Button className="mt-4" variant="secondary" onClick={onClose}>
                先关闭
              </Button>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {entries.map((entry) => {
                const selected = entry.id === selectingId
                return (
                  <button
                    key={entry.id}
                    type="button"
                    data-testid={`sample-card-${entry.id}`}
                    onClick={() => void choose(entry.id)}
                    disabled={Boolean(selectingId)}
                    className="group relative overflow-hidden rounded-card border border-line bg-surface text-left transition-colors hover:border-brand hover:bg-surface-hover disabled:cursor-wait disabled:opacity-70"
                  >
                    <span className="relative block aspect-[4/3] overflow-hidden bg-panel">
                      <img
                        src={sampleImageSrc(entry.thumbnail)}
                        alt={`${entry.title}的缩略图`}
                        className="size-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                        loading="lazy"
                      />
                      {entry.placeholder ? (
                        <DemoTag
                          text="占位示例"
                          className="absolute left-3 top-3 shadow-card"
                        />
                      ) : null}
                      {entry.featured ? (
                        <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-pill bg-surface/95 px-2.5 py-1 text-sm font-medium text-brand-ink shadow-card">
                          <Star className="size-3.5" aria-hidden="true" />
                          首页案例
                        </span>
                      ) : null}
                      {brokenIds.includes(entry.id) ? (
                        <span
                          data-testid={`sample-broken-${entry.id}`}
                          className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-pill bg-suspected-soft px-2.5 py-1 text-sm font-medium text-suspected-ink shadow-card"
                        >
                          <CircleAlert className="size-3.5" aria-hidden="true" />
                          数据有误
                        </span>
                      ) : null}
                      {selected ? (
                        <span className="absolute inset-0 flex items-center justify-center bg-surface/70">
                          <LoaderCircle
                            className="size-7 animate-spin text-brand-ink"
                            aria-hidden="true"
                          />
                          <span className="ml-2 font-medium text-primary">正在载入…</span>
                        </span>
                      ) : null}
                    </span>
                    <span className="block p-4">
                      <span className="flex items-start gap-2">
                        <ImageIcon
                          className="mt-1 size-4 shrink-0 text-brand-ink"
                          aria-hidden="true"
                        />
                        <span className="font-semibold text-primary">{entry.title}</span>
                      </span>
                      <span className="mt-2 block text-sm leading-relaxed text-secondary">
                        {entry.description}
                      </span>
                      <span className="mt-3 flex flex-wrap gap-2">
                        {entry.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-pill bg-panel px-2.5 py-1 text-sm text-secondary"
                          >
                            {tag}
                          </span>
                        ))}
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>
          )}

          {error && entries.length > 0 ? (
            <p role="alert" className="mt-4 rounded-control bg-suspected-soft px-3 py-2 text-sm text-suspected-ink">
              {error}
            </p>
          ) : null}
        </div>

        <p className="border-t border-line bg-panel px-6 py-3 text-sm text-secondary">
          占位示例是教学示意，组员制作真实照片后会在后续轮次替换。
        </p>
      </div>
    </div>
  )
}
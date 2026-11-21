// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'

import { Button } from './Button'

export interface PopoverProps {
  triggerLabel: string
  title: string
  children: ReactNode
}

export function Popover({ triggerLabel, title, children }: PopoverProps) {
  const [open, setOpen] = useState(false)
  const wrapperRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) {
      return
    }
    const onPointerDown = (event: MouseEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div ref={wrapperRef} className="relative inline-block">
      <Button
        variant="secondary"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((current) => !current)}
      >
        {triggerLabel}
      </Button>
      {open && (
        <div
          role="dialog"
          aria-label={title}
          className="absolute left-0 z-20 mt-2 w-72 rounded-card border border-line bg-surface p-4 shadow-pop"
        >
          <p className="text-sm font-semibold text-primary">{title}</p>
          <div className="mt-2 text-sm leading-relaxed text-secondary">{children}</div>
        </div>
      )}
    </div>
  )
}

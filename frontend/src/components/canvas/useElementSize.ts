// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R3A
import { useLayoutEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'

export interface ElementSize {
  width: number
  height: number
}

/** 监听画布容器的真实像素尺寸，窗口或侧栏变化时重新适配图片。 */
export function useElementSize<T extends HTMLElement>(): {
  ref: RefObject<T | null>
  size: ElementSize
} {
  const ref = useRef<T>(null)
  const [size, setSize] = useState<ElementSize>({ width: 0, height: 0 })

  useLayoutEffect(() => {
    const element = ref.current
    if (!element) {
      return
    }

    const update = () => {
      const rect = element.getBoundingClientRect()
      const next = {
        width: Math.max(0, Math.round(rect.width)),
        height: Math.max(0, Math.round(rect.height)),
      }
      setSize((current) =>
        current.width === next.width && current.height === next.height ? current : next,
      )
    }

    update()
    const observer = new ResizeObserver(update)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return { ref, size }
}

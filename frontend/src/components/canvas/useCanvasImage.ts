// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R3A
import { useEffect, useState } from 'react'

interface LoadedImage {
  src: string
  element: HTMLImageElement
}

/** 自己加载图片，避免再引入一个只为获取 Image 对象的依赖。 */
export function useCanvasImage(src: string | null): {
  image: HTMLImageElement | null
  failed: boolean
} {
  const [loaded, setLoaded] = useState<LoadedImage | null>(null)
  const [failedSrc, setFailedSrc] = useState<string | null>(null)

  useEffect(() => {
    if (!src) {
      return
    }
    let active = true
    const element = new Image()
    element.onload = () => {
      if (active) {
        setLoaded({ src, element })
      }
    }
    element.onerror = () => {
      if (active) {
        setFailedSrc(src)
      }
    }
    element.src = src

    return () => {
      active = false
      element.onload = null
      element.onerror = null
    }
  }, [src])

  return {
    image: src && loaded?.src === src ? loaded.element : null,
    failed: Boolean(src) && failedSrc === src,
  }
}

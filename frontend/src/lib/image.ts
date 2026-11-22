// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R3A；修改：R3B 2026-11-22
import { MAX_UPLOAD_BYTES } from '../config/detection'

export interface ImageDimensions {
  width: number
  height: number
}

export type ImageValidation = { ok: true } | { ok: false; message: string }

const JPEG_MAGIC = [0xff, 0xd8, 0xff]
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

function startsWith(bytes: Uint8Array, magic: number[]): boolean {
  return magic.every((value, index) => bytes[index] === value)
}

/** 前端先查 JPG/PNG 文件头和 10MB 上限，避免把明显不合法的文件读进内存。 */
export async function validateImageFile(file: File): Promise<ImageValidation> {
  if (file.size === 0) {
    return { ok: false, message: '这个文件是空的，请重新选择图片。' }
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { ok: false, message: '图片超过 10MB，请压缩到 10MB 以内再上传。' }
  }

  const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer())
  const isJpeg = startsWith(bytes, JPEG_MAGIC)
  const isPng = startsWith(bytes, PNG_MAGIC)
  if (!isJpeg && !isPng) {
    return { ok: false, message: '图片格式不支持，请选择 JPG 或 PNG 文件。' }
  }
  return { ok: true }
}

/**
 * 读取浏览器显示时的 naturalWidth/naturalHeight。
 * 现代浏览器会自动应用 EXIF 方向，因此这里拿到的是校正方向后的显示尺寸。
 */
export function loadImageDimensions(src: string): Promise<ImageDimensions> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => {
      if (image.naturalWidth <= 0 || image.naturalHeight <= 0) {
        reject(new Error('图片尺寸无效'))
        return
      }
      resolve({ width: image.naturalWidth, height: image.naturalHeight })
    }
    image.onerror = () => reject(new Error('图片无法解码'))
    image.src = src
  })
}

export function orientationMatches(
  browser: ImageDimensions,
  backend: ImageDimensions,
): boolean {
  return browser.width === backend.width && browser.height === backend.height
}

export function orientationLogMessage(
  browser: ImageDimensions,
  backend: ImageDimensions,
): string {
  const note = orientationMatches(browser, backend) ? '方向一致' : '方向可能不一致'
  return `[PathLab] 图片方向检查：浏览器显示 ${browser.width}×${browser.height}，后端返回 ${backend.width}×${backend.height}（${note}）。`
}

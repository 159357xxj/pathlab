// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-23，R4B-fix1
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { imageSizeFromBuffer } from './imageFileSize'

const FRONTEND_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..',
)

async function sizeOf(relativePath: string) {
  const filePath = path.join(FRONTEND_ROOT, relativePath)
  return imageSizeFromBuffer(await readFile(filePath), filePath)
}

describe('JPG/PNG 显示尺寸', () => {
  it('按 EXIF Orientation=6 返回浏览器显示的 600×800', async () => {
    const size = await sizeOf('src/lib/__fixtures__/exif-orientation-6.jpg')
    expect(size).toEqual({ width: 600, height: 800, orientation: 6 })
  })

  it('普通图片返回原始宽高', async () => {
    const size = await sizeOf('public/samples/sample-01.jpg')
    expect(size).toEqual({ width: 1600, height: 1200, orientation: 1 })
  })

  it('PNG 返回文件头宽高', () => {
    const bytes = new Uint8Array(24)
    bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    const view = new DataView(bytes.buffer)
    view.setUint32(16, 640, false)
    view.setUint32(20, 480, false)
    expect(imageSizeFromBuffer(bytes, 'test.png')).toEqual({
      width: 640,
      height: 480,
      orientation: 1,
    })
  })
})
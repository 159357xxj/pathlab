// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-23，R4B-fix1；修改：R4B-fix2 2026-11-24
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { imageSizeFromBuffer } from './imageFileSize'

const FRONTEND_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..',
)
const FIXTURE = path.join(
  FRONTEND_ROOT,
  'src',
  'lib',
  '__fixtures__',
  'exif-orientation-6.jpg',
)

async function sizeOf(relativePath: string) {
  const filePath = path.join(FRONTEND_ROOT, relativePath)
  return imageSizeFromBuffer(await readFile(filePath), filePath)
}

function concat(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0)
  const output = new Uint8Array(total)
  let offset = 0
  for (const part of parts) {
    output.set(part, offset)
    offset += part.length
  }
  return output
}

function xmpApp1(): Uint8Array {
  const xml =
    'http://ns.adobe.com/xap/1.0/\u0000' +
    '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"/></x:xmpmeta>'
  const payload = new TextEncoder().encode(xml)
  const segment = new Uint8Array(4 + payload.length)
  const view = new DataView(segment.buffer)
  segment[0] = 0xff
  segment[1] = 0xe1
  view.setUint16(2, payload.length + 2, false)
  segment.set(payload, 4)
  return segment
}

function firstApp1Range(bytes: Uint8Array): { start: number; end: number } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let offset = 2
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1
      continue
    }
    let markerOffset = offset + 1
    while (markerOffset < bytes.length && bytes[markerOffset] === 0xff) {
      markerOffset += 1
    }
    if (markerOffset + 3 > bytes.length) {
      break
    }
    const marker = bytes[markerOffset]
    if (
      marker === 0xd8 ||
      marker === 0x01 ||
      (marker >= 0xd0 && marker <= 0xd7)
    ) {
      offset = markerOffset + 1
      continue
    }
    if (marker === 0xd9 || marker === 0xda) {
      break
    }
    const length = view.getUint16(markerOffset + 1, false)
    const end = markerOffset + 1 + length
    if (marker === 0xe1) {
      return { start: offset, end }
    }
    offset = end
  }
  throw new Error('fixture 里没有 APP1')
}

async function xmpFixture(where: 'before' | 'after' | 'multiple') {
  const bytes = new Uint8Array(await readFile(FIXTURE))
  const range = firstApp1Range(bytes)
  const xmp = xmpApp1()
  if (where === 'before') {
    return concat([
      bytes.subarray(0, range.start),
      xmp,
      bytes.subarray(range.start),
    ])
  }
  if (where === 'multiple') {
    return concat([
      bytes.subarray(0, range.end),
      xmp,
      xmpApp1(),
      bytes.subarray(range.end),
    ])
  }
  return concat([
    bytes.subarray(0, range.end),
    xmp,
    bytes.subarray(range.end),
  ])
}

async function withoutExif() {
  const bytes = new Uint8Array(await readFile(FIXTURE))
  const range = firstApp1Range(bytes)
  return concat([
    bytes.subarray(0, range.start),
    bytes.subarray(range.end),
  ])
}

describe('JPG/PNG 显示尺寸', () => {
  it('按 EXIF Orientation=6 返回浏览器显示的 600×800', async () => {
    const size = await sizeOf('src/lib/__fixtures__/exif-orientation-6.jpg')
    expect(size).toEqual({ width: 600, height: 800, orientation: 6 })
  })

  it('EXIF 后插入 XMP APP1 不会抹掉 Orientation=6', async () => {
    expect(imageSizeFromBuffer(await xmpFixture('after'))).toEqual({
      width: 600,
      height: 800,
      orientation: 6,
    })
  })

  it('XMP APP1 在 EXIF 前、以及多段 APP1 时仍保留方向', async () => {
    expect(imageSizeFromBuffer(await xmpFixture('before'))).toEqual({
      width: 600,
      height: 800,
      orientation: 6,
    })
    expect(imageSizeFromBuffer(await xmpFixture('multiple'))).toEqual({
      width: 600,
      height: 800,
      orientation: 6,
    })
  })

  it('没有 EXIF 的 JPEG 返回编码宽高和方向 1', async () => {
    expect(imageSizeFromBuffer(await withoutExif())).toEqual({
      width: 800,
      height: 600,
      orientation: 1,
    })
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
// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-23，R4B-fix1；修改：R4B-fix2 2026-11-24
/**
 * 从 JPG/PNG 文件头读取“浏览器显示尺寸”。
 * JPEG 的 EXIF Orientation=5~8 会把宽高对调，必须和浏览器、后端保持一致；
 * 不能只返回 SOF 里的编码尺寸，否则带方向的手机照片会通过不了内容校验。
 */

export interface ImageSize {
  width: number
  height: number
  /** JPEG 的 EXIF Orientation；PNG 或没有方向信息时为 1。 */
  orientation?: number
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
const EXIF_HEADER = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00]

function startsWith(bytes: Uint8Array, prefix: readonly number[]): boolean {
  return prefix.every((value, index) => bytes[index] === value)
}

function pngSize(bytes: Uint8Array): ImageSize | null {
  if (bytes.length < 24 || !startsWith(bytes, PNG_SIGNATURE)) {
    return null
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  return {
    width: view.getUint32(16, false),
    height: view.getUint32(20, false),
    orientation: 1,
  }
}

/**
 * 只有真正的 Exif APP1 才返回方向；XMP 等其他 APP1 返回 null。
 * 这样 XMP 出现在 Exif 前后都不会把已经读到的方向覆盖成 1。
 */
function exifOrientation(payload: Uint8Array): number | null {
  if (payload.length < 14 || !startsWith(payload, EXIF_HEADER)) {
    return null
  }

  const view = new DataView(
    payload.buffer,
    payload.byteOffset,
    payload.byteLength,
  )
  const tiffStart = 6
  const littleEndian =
    payload[tiffStart] === 0x49 && payload[tiffStart + 1] === 0x49
  const bigEndian =
    payload[tiffStart] === 0x4d && payload[tiffStart + 1] === 0x4d
  if (!littleEndian && !bigEndian) {
    return null
  }
  if (view.getUint16(tiffStart + 2, littleEndian) !== 42) {
    return null
  }

  const ifdOffset = view.getUint32(tiffStart + 4, littleEndian)
  const ifdStart = tiffStart + ifdOffset
  if (ifdStart + 2 > payload.length) {
    return null
  }
  const entryCount = view.getUint16(ifdStart, littleEndian)
  for (let index = 0; index < entryCount; index += 1) {
    const entry = ifdStart + 2 + index * 12
    if (entry + 12 > payload.length) {
      break
    }
    const tag = view.getUint16(entry, littleEndian)
    if (tag !== 0x0112) {
      continue
    }
    const type = view.getUint16(entry + 2, littleEndian)
    const count = view.getUint32(entry + 4, littleEndian)
    if (count < 1) {
      return null
    }
    if (type === 3) {
      return view.getUint16(entry + 8, littleEndian)
    }
    if (type === 4) {
      return view.getUint32(entry + 8, littleEndian)
    }
    return null
  }
  return null
}

function jpegSize(bytes: Uint8Array): ImageSize | null {
  if (
    bytes.length < 4 ||
    bytes[0] !== 0xff ||
    bytes[1] !== 0xd8
  ) {
    return null
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let offset = 2
  let orientation = 1

  while (offset + 1 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1
      continue
    }

    let markerOffset = offset + 1
    while (markerOffset < bytes.length && bytes[markerOffset] === 0xff) {
      markerOffset += 1
    }
    if (markerOffset >= bytes.length) {
      break
    }
    const marker = bytes[markerOffset]
    offset = markerOffset + 1

    if (
      marker === 0xd8 ||
      marker === 0x01 ||
      (marker >= 0xd0 && marker <= 0xd7)
    ) {
      continue
    }
    if (marker === 0xd9 || marker === 0xda) {
      break
    }
    if (offset + 2 > bytes.length) {
      break
    }

    const segmentLength = view.getUint16(offset, false)
    if (segmentLength < 2 || offset + segmentLength > bytes.length) {
      break
    }
    const payloadStart = offset + 2
    const payloadEnd = offset + segmentLength

    if (marker === 0xe1) {
      const parsedOrientation = exifOrientation(
        bytes.subarray(payloadStart, payloadEnd),
      )
      if (parsedOrientation !== null) {
        orientation = parsedOrientation
      }
    }

    const isStartOfFrame =
      marker >= 0xc0 &&
      marker <= 0xcf &&
      ![0xc4, 0xc8, 0xcc].includes(marker)
    if (isStartOfFrame && segmentLength >= 7) {
      const encodedHeight = view.getUint16(payloadStart + 1, false)
      const encodedWidth = view.getUint16(payloadStart + 3, false)
      const swapped = orientation >= 5 && orientation <= 8
      return {
        width: swapped ? encodedHeight : encodedWidth,
        height: swapped ? encodedWidth : encodedHeight,
        orientation,
      }
    }

    offset += segmentLength
  }
  return null
}

/** 按文件签名读取 JPG/PNG；JPEG 会应用 EXIF 方向并返回校正后的宽高。 */
export function imageSizeFromBuffer(
  bytes: Uint8Array,
  fileName = '',
): ImageSize | null {
  if (fileName.toLowerCase().endsWith('.png') || startsWith(bytes, PNG_SIGNATURE)) {
    return pngSize(bytes)
  }
  if (/\.(?:jpe?g)$/i.test(fileName) || (bytes[0] === 0xff && bytes[1] === 0xd8)) {
    return jpegSize(bytes)
  }
  return pngSize(bytes) ?? jpegSize(bytes)
}
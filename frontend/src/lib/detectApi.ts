// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-22，R3B；修改：R4A 2026-11-22；修改：R7 2026-11-28
import { z } from 'zod'

import { DETECTION_TIMEOUT_MS } from '../config/detection'
import { detectionTargetSchema, type DetectionTargetData } from '../content/schema'

const detectionResponseSchema = z.object({
  image: z.object({
    width: z.number().int().positive(),
    height: z.number().int().positive(),
  }),
  model: z.string(),
  conf_floor: z.number(),
  default_threshold: z.number(),
  review_overlap_ratio: z.number(),
  inference_ms: z.number().int().nonnegative(),
  detections: z.array(detectionTargetSchema),
})

export interface DetectionResponse {
  image: { width: number; height: number }
  model: string
  conf_floor: number
  default_threshold: number
  review_overlap_ratio: number
  inference_ms: number
  detections: DetectionTargetData[]
}

export type DetectErrorKind =
  | 'timeout'
  | 'offline'
  | 'too-large'
  | 'bad-request'
  | 'bad-polygons'
  | 'unavailable'
  | 'server'

interface ErrorCopy {
  title: string
  message: string
}

/** 每种失败都给一句能照着做的话，界面和测试共用这份文案。 */
const ERROR_COPY: Record<DetectErrorKind, ErrorCopy> = {
  timeout: {
    title: '检测超时',
    message: '检测超过 20 秒仍未完成。可以先使用预设示例，或稍后重试。',
  },
  offline: {
    title: '检测服务离线',
    message: '无法连接后端检测服务。请确认后端已启动；也可以先使用预设示例。',
  },
  'too-large': {
    title: '图片太大（413）',
    message: '后端没有接收这张图片，请压缩到 10MB 以内再试。',
  },
  'bad-request': {
    title: '图片无法识别（400）',
    message:
      '后端没有接受这个文件：可能不是真正的 JPG 或 PNG，或者图片已损坏。请换一张图片再试。',
  },
  'bad-polygons': {
    title: '盲道标注有误（422）',
    message: '检测没有开始。请检查盲道区域是否完整，再重画或调整顶点。',
  },
  unavailable: {
    title: '模型未加载（503）',
    message:
      '模型文件缺失。请把 yolo11n.pt 放到 backend/models/ 目录后重启后端；也可以先使用预设示例。',
  },
  server: {
    title: '检测失败',
    message: '检测服务处理请求时出错，请稍后重试。',
  },
}

export class DetectApiError extends Error {
  readonly kind: DetectErrorKind
  readonly title: string
  readonly status: number | null

  constructor(kind: DetectErrorKind, status: number | null = null, detail?: string) {
    const copy = ERROR_COPY[kind]
    // 后端带了更具体的说明（例如“图片无法读取，请上传有效的 JPEG 或 PNG 图片”）
    // 时优先显示它，用户能照着改；否则用本地默认文案。
    const message = detail && detail.trim() ? detail.trim() : copy.message
    super(message)
    this.name = 'DetectApiError'
    this.kind = kind
    this.title = copy.title
    this.status = status
  }
}

export function detectErrorForStatus(
  status: number,
  detail?: string,
): DetectApiError {
  if (status === 413) {
    return new DetectApiError('too-large', status, detail)
  }
  if (status === 400) {
    return new DetectApiError('bad-request', status, detail)
  }
  if (status === 422) {
    return new DetectApiError('bad-polygons', status, detail)
  }
  if (status === 503) {
    return new DetectApiError('unavailable', status, detail)
  }
  return new DetectApiError('server', status, detail)
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

function hasBackendError(body: unknown): boolean {
  if (typeof body !== 'object' || body === null) {
    return false
  }
  const error = (body as Record<string, unknown>).error
  return (
    typeof error === 'object' &&
    error !== null &&
    typeof (error as Record<string, unknown>).message === 'string'
  )
}

/** 取后端返回的中文说明；没有就返回 undefined，让本地默认文案兜底。 */
function backendErrorMessage(body: unknown): string | undefined {
  if (!hasBackendError(body)) {
    return undefined
  }
  const error = (body as { error: { message: string } }).error
  return error.message
}

function parseDetectionResponse(body: unknown): DetectionResponse {
  const parsed = detectionResponseSchema.safeParse(body)
  if (!parsed.success) {
    throw new DetectApiError('server')
  }
  return parsed.data
}

/**
 * 调用一次 /api/detect。20 秒内没有完成就中止；图片只放在 multipart
 * 请求体里，不写磁盘。盲道不合法等错误由调用方显示 DetecApiError 的文案。
 */
export async function requestDetection(
  file: File,
  polygons: number[][][],
): Promise<DetectionResponse> {
  const form = new FormData()
  form.append('file', file, file.name || 'photo.jpg')
  form.append('polygons', JSON.stringify(polygons))

  const controller = new AbortController()
  let timedOut = false
  const timeout = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, DETECTION_TIMEOUT_MS)

  try {
    const response = await fetch('/api/detect', {
      method: 'POST',
      body: form,
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    })

    let body: unknown = null
    try {
      body = await response.json()
    } catch {
      body = null
    }

    if (!response.ok) {
      // Vite 开发代理在后端未启动时通常返回没有 PathLab JSON 的 500/502/504；
      // 这类情况按“离线”提示，才能明确建议改用预设示例。
      const proxyOffline =
        (response.status === 500 && !hasBackendError(body)) ||
        response.status === 502 ||
        response.status === 504
      if (proxyOffline) {
        throw new DetectApiError('offline', response.status)
      }
      throw detectErrorForStatus(response.status, backendErrorMessage(body))
    }

    return parseDetectionResponse(body)
  } catch (error) {
    if (timedOut) {
      throw new DetectApiError('timeout')
    }
    if (error instanceof DetectApiError) {
      throw error
    }
    if (isAbortError(error)) {
      throw new DetectApiError('timeout')
    }
    throw new DetectApiError('offline')
  } finally {
    clearTimeout(timeout)
  }
}

export function polygonsForRequest(
  polygons: ReadonlyArray<{ points: ReadonlyArray<{ x: number; y: number }> }>,
): number[][][] {
  return polygons.map((polygon) =>
    polygon.points.map((point) => [
      Math.round(point.x * 100) / 100,
      Math.round(point.y * 100) / 100,
    ]),
  )
}
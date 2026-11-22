// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-22，R4A
/**
 * 预设示例的读取入口。文件全部放在 public/samples 下，用相对地址获取，
 * 因此关闭后端甚至断网时仍能使用；不会向 /api 发请求。
 */
import type { ZodError } from 'zod'

import {
  sampleIndexSchema,
  sampleSchema,
  type Sample,
  type SampleIndexEntry,
} from '../content/schema'

const SAMPLE_BASE = `${import.meta.env.BASE_URL}samples/`

export class SampleLoadError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'SampleLoadError'
  }
}

function describeZodError(error: ZodError): string {
  return error.issues
    .map((issue) => {
      const path = issue.path.length > 0 ? issue.path.join('.') : '根节点'
      return `${path}：${issue.message}`
    })
    .join('；')
}

async function fetchJson(path: string): Promise<unknown> {
  let response: Response
  try {
    response = await fetch(`${SAMPLE_BASE}${path}`, {
      headers: { Accept: 'application/json' },
    })
  } catch {
    throw new SampleLoadError('无法读取示例文件，请确认网站文件完整。')
  }
  if (!response.ok) {
    throw new SampleLoadError(`示例文件读取失败（HTTP ${response.status}）。`)
  }
  try {
    return await response.json()
  } catch {
    throw new SampleLoadError('示例文件不是有效的 JSON。')
  }
}

export function sampleImageSrc(fileName: string): string {
  return `${SAMPLE_BASE}${fileName}`
}

let indexPromise: Promise<SampleIndexEntry[]> | null = null
const samplePromises = new Map<string, Promise<Sample>>()

export function loadSampleIndex(): Promise<SampleIndexEntry[]> {
  if (!indexPromise) {
    indexPromise = fetchJson('index.json')
      .then((body) => {
        const parsed = sampleIndexSchema.safeParse(body)
        if (!parsed.success) {
          throw new SampleLoadError(
            `index.json 格式不正确：${describeZodError(parsed.error)}`,
          )
        }
        return parsed.data
      })
      .catch((error: unknown) => {
        indexPromise = null
        throw error
      })
  }
  return indexPromise
}

export function loadSample(id: string): Promise<Sample> {
  if (!/^sample-\d{2}$/.test(id)) {
    return Promise.reject(new SampleLoadError(`找不到示例“${id}”。`))
  }
  const cached = samplePromises.get(id)
  if (cached) {
    return cached
  }

  const promise = fetchJson(`${id}.json`)
    .then((body) => {
      const parsed = sampleSchema.safeParse(body)
      if (!parsed.success) {
        throw new SampleLoadError(
          `${id}.json 格式不正确：${describeZodError(parsed.error)}`,
        )
      }
      if (parsed.data.id !== id) {
        throw new SampleLoadError(
          `${id}.json 的 id 是“${parsed.data.id}”，与文件名不一致。`,
        )
      }
      return parsed.data
    })
    .catch((error: unknown) => {
      samplePromises.delete(id)
      throw error
    })

  samplePromises.set(id, promise)
  return promise
}

export function featuredSample(entries: readonly SampleIndexEntry[]): SampleIndexEntry | null {
  return entries.find((entry) => entry.featured) ?? entries[0] ?? null
}
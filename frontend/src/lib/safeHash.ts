// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R7-fix1
/**
 * 锚点解析的安全版本。浏览器地址栏里的 `#%E0%A4%A` 这类残缺百分号编码会让
 * decodeURIComponent 抛出 URIError，R7 审核 R7-01 就是整站因此白屏。
 * 这里永远返回字符串：解析失败时退回原始文本，交给 getElementById 自然找不到。
 */
export function decodeHashId(hash: string): string {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash
  if (raw.length === 0) {
    return ''
  }
  try {
    return decodeURIComponent(raw)
  } catch {
    return raw
  }
}

/** 地址栏里是否有锚点（空字符串或只有 # 都算没有）。 */
export function hasHashId(hash: string): boolean {
  return decodeHashId(hash).length > 0
}
// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R8
// 离线检查：扫描 frontend/dist 构建产物，确认页面运行时不会请求任何外部网络资源。
//
// 判断分两层：
//   1. 请求上下文才是硬性违规：src= / href= / url() / @import / fetch() / import() /
//      new Worker|WebSocket|EventSource，只要指向 http(s):// 或 // 开头的外部地址就直接失败，
//      无论白名单怎么写。CDN、网络字体、统计脚本都是这样被抓住的。
//   2. 其余 http(s) 字符串只是库内部的报错链接、JSON Schema 的 $id、SVG/XML 命名空间，
//      它们不会被浏览器请求。白名单只允许 XML 命名空间；其余必须逐条登记在
//      DOC_STRING_ALLOWLIST 里并写明来源，出现新的外部字符串同样失败，逼人复核。
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.resolve(HERE, '..', 'dist')

const TEXT_EXTENSIONS = new Set(['.html', '.htm', '.js', '.mjs', '.css', '.json', '.svg', '.webmanifest', '.map'])

/** XML / SVG 命名空间：写法上是 URL，但浏览器只当标识符，不联网。 */
const NAMESPACE_ALLOWLIST = [
  'http://www.w3.org/',
  'http://www.w3.org/2000/svg',
  'http://www.w3.org/1999/xlink',
  'http://www.w3.org/1999/xhtml',
  'http://www.w3.org/XML/1998/namespace',
]

/** 库内部的说明性字符串（报错链接、schema $id），确认不会被请求。 */
const DOC_STRING_ALLOWLIST = [
  { prefix: 'http://json-schema.org/', reason: 'zod 内部 JSON Schema $id 常量' },
  { prefix: 'https://json-schema.org/', reason: 'zod 内部 JSON Schema $id 常量' },
  { prefix: 'https://react.dev/errors/', reason: 'React 报错页链接，只在控制台文本里' },
  { prefix: 'https://reactrouter.com/', reason: 'react-router 警告文本里的文档链接' },
  { prefix: 'https://github.com/konvajs/', reason: 'konva 报错文本里的 issue 链接' },
  { prefix: 'https://konvajs.org/', reason: 'konva 报错文本里的文档链接' },
  { prefix: 'https://konvajs.github.io/', reason: 'konva 报错文本里的文档链接' },
  { prefix: 'https://tailwindcss.com', reason: 'Tailwind 注释里的官网地址' },
  { prefix: 'https://github.com/ungap/', reason: 'ungap polyfill 注释里的仓库地址' },
  { prefix: 'http://localhost', reason: '开发用默认地址，生产页面不会用到' },
  { prefix: 'http://[${e}]', reason: 'zod 校验 IPv6 字面量时拼的测试字符串，不发起请求' },
]

const URL_PATTERN = /https?:\/\/[^\s"'`)<>,;|\\]+/g

/** 请求上下文：出现这些写法才会真的联网。 */
const REQUEST_CONTEXT_PATTERNS = [
  { name: 'HTML 属性', pattern: /(?:src|href|poster|action|data-src)\s*=\s*["']?(?:https?:)?\/\/[^"'\s>]+/gi },
  { name: 'CSS url()', pattern: /url\(\s*["']?(?:https?:)?\/\/[^"')]+/gi },
  { name: 'CSS @import', pattern: /@import\s+(?:url\()?\s*["']?(?:https?:)?\/\/[^"'\s)]+/gi },
  { name: 'fetch()', pattern: /fetch\(\s*["'`](?:https?:)?\/\//gi },
  { name: 'import()', pattern: /import\(\s*["'`](?:https?:)?\/\//gi },
  { name: 'Worker/WebSocket/EventSource', pattern: /new\s+(?:Worker|SharedWorker|WebSocket|EventSource)\(\s*["'`](?:https?:)?\/\//gi },
  { name: 'script/link 标签', pattern: /<(?:script|link|img|iframe)[^>]+(?:src|href)\s*=\s*["'](?:https?:)?\/\//gi },
]

function isNamespace(url) {
  return NAMESPACE_ALLOWLIST.some((prefix) => url.startsWith(prefix))
}

function docReason(url) {
  const hit = DOC_STRING_ALLOWLIST.find((entry) => url.startsWith(entry.prefix))
  return hit ? hit.reason : null
}

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  const files = []
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      files.push(...(await walk(full)))
      continue
    }
    if (TEXT_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
      files.push(full)
    }
  }
  return files
}

async function main() {
  let files
  try {
    files = await walk(DIST)
  } catch {
    console.error(`[离线检查] 找不到构建产物目录：${DIST}`)
    console.error('[离线检查] 请先在 frontend 目录运行 npm run build')
    process.exit(1)
  }

  if (files.length === 0) {
    console.error(`[离线检查] 构建产物目录里没有可检查的文本文件：${DIST}`)
    process.exit(1)
  }

  const violations = []
  const unregistered = []
  const knownStrings = new Map()

  for (const file of files) {
    const relative = path.relative(DIST, file).replace(/\\/g, '/')
    const text = await readFile(file, 'utf8')

    for (const context of REQUEST_CONTEXT_PATTERNS) {
      for (const match of text.matchAll(context.pattern)) {
        violations.push(`${relative}｜${context.name}｜${match[0].slice(0, 120)}`)
      }
    }

    for (const match of text.matchAll(URL_PATTERN)) {
      const url = match[0]
      if (isNamespace(url)) {
        continue
      }
      const reason = docReason(url)
      if (reason) {
        knownStrings.set(url, reason)
        continue
      }
      unregistered.push(`${relative}｜${url}`)
    }
  }

  console.log(`[离线检查] 已扫描 ${files.length} 个构建文本文件：${DIST}`)
  console.log(`[离线检查] 请求上下文违规：${violations.length} 处`)
  console.log(`[离线检查] 未登记的外部字符串：${unregistered.length} 处`)
  console.log(`[离线检查] 已登记的非请求字符串：${knownStrings.size} 个`)

  if (knownStrings.size > 0) {
    console.log('[离线检查] 以下字符串只是报错链接或 schema 标识，已逐条登记：')
    for (const [url, reason] of [...knownStrings.entries()].sort()) {
      console.log(`  - ${url}（${reason}）`)
    }
  }

  if (violations.length > 0) {
    console.error('[离线检查] 失败：发现会请求外部网络的写法：')
    for (const item of violations) {
      console.error(`  - ${item}`)
    }
    process.exit(1)
  }

  if (unregistered.length > 0) {
    console.error('[离线检查] 失败：发现未登记的外部字符串，需要人工确认它不会被请求：')
    for (const item of unregistered) {
      console.error(`  - ${item}`)
    }
    console.error('[离线检查] 确认安全后，把它加到本脚本的 DOC_STRING_ALLOWLIST 并写明来源。')
    process.exit(1)
  }

  console.log('[离线检查] 通过：构建产物里没有任何外部网络请求。')
}

await main()
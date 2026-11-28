// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R8；修改：R8-fix1 2026-11-28
// 离线检查：扫描 frontend/dist 构建产物，确认页面运行时不请求任何外部网络资源。
//
// 判定分三层，任何一层发现问题都会让命令失败：
//   1. 字面量请求：src= / href= / url() / @import / fetch("http…") / import("http…") /
//      new Worker|WebSocket|EventSource("http…") 这类写法直接失败。CDN、网络字体、统计脚本都是这样抓住的。
//   2. 变量间接请求（R8-fix1 新增）：先用正则把 `const/let/var 名字 = "…"` 收成一张表，再检查
//      fetch(名字) / import(名字) / new Worker(名字) / .src = 名字 / .href = 名字 / XHR.open(…, 名字)。
//      这样 `const address="https://…";fetch(address)` 也会被抓住，而不是因为“不是字面量”漏过去。
//   3. 其余 http(s) 字符串：只允许两类，且都必须**完全相等**才放行（不再按域名前缀放行，避免
//      `https://tailwindcss.com.audit.invalid/…` 这种相似域名混过去）：
//        a. XML/SVG 命名空间，浏览器只当标识符，不联网；
//        b. 已确证的库内部文本（报错链接、JSON Schema $id），逐条写明来源。
//      出现新的外部字符串同样失败，逼人复核。
//
// 覆盖范围（也打印在结果里，避免把静态证据当成运行时证据）：
//   - 静态证据：dist 里所有 .html/.js/.css/.json/.svg/.webmanifest/.map 文本文件；
//     变量解析只做“同文件内、简单字符串字面量赋值”这一层，复杂的动态拼接需要人工复核。
//   - 运行时证据：`npm run e2e` 第一条用例在真实浏览器里断言全程没有非 127.0.0.1 的请求。
//   两者互为补充：静态扫描能覆盖所有代码路径，运行时断言能覆盖真正的请求行为。
//
// 脚本自己会先跑一遍内置负例（`--self-test` 或默认都会跑），确认负例确实被判为违规，
// 避免“只改成功文案、实际漏报”的情况。
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.resolve(HERE, '..', 'dist')

const TEXT_EXTENSIONS = new Set(['.html', '.htm', '.js', '.mjs', '.css', '.json', '.svg', '.webmanifest', '.map'])

/** XML / SVG 命名空间：完全相等才放行（http://www.w3.org/audit.js 这类相似地址不算）。 */
const NAMESPACE_STRINGS = new Set([
  'http://www.w3.org/2000/svg',
  'http://www.w3.org/1999/xlink',
  'http://www.w3.org/1999/xhtml',
  'http://www.w3.org/XML/1998/namespace',
  'http://www.w3.org/2000/xmlns/',
  'http://www.w3.org/1998/Math/MathML',
])

/** 库内部的说明性字符串（报错链接、schema $id）：必须一字不差才放行，并写明来源。 */
const NON_REQUEST_STRINGS = new Map([
  ['http://json-schema.org/draft-04/schema#', 'zod 内部 JSON Schema $id 常量'],
  ['http://json-schema.org/draft-07/schema#', 'zod 内部 JSON Schema $id 常量'],
  ['https://json-schema.org/draft/2020-12/schema', 'zod 内部 JSON Schema $id 常量'],
  ['https://react.dev/errors/', 'React 报错页链接前缀，只在控制台文本里'],
  ['https://reactrouter.com/en/main/routers/picking-a-router.', 'react-router 警告文本里的文档链接'],
  ['https://github.com/konvajs/react-konva/issues/194', 'konva 报错文本里的 issue 链接'],
  ['https://github.com/konvajs/react-konva/issues/256', 'konva 报错文本里的 issue 链接'],
  ['https://konvajs.org/docs/posts/Tainted_Canvas.html.', 'konva 报错文本里的文档链接'],
  ['https://konvajs.github.io/docs/react/DOM_Portal.html', 'konva 报错文本里的文档链接'],
  ['https://tailwindcss.com', 'Tailwind 注释里的官网地址'],
  ['https://github.com/ungap/url-search-params.', 'ungap polyfill 注释里的仓库地址'],
  ['http://localhost', '开发用默认地址，生产页面不会用到'],
  ['http://[${e}]', 'zod 校验 IPv6 字面量时拼的测试字符串，不发起请求'],
])

const URL_PATTERN = /https?:\/\/[^\s"'`)<>,;|\\]+/g

/** 请求上下文：出现这些写法才会真的联网。`(?:https?:)?//` 覆盖协议相对地址。 */
const LITERAL_REQUEST_PATTERNS = [
  { name: 'HTML 属性', pattern: /(?:src|href|poster|action|data-src)\s*=\s*["']?(?:https?:)?\/\/[^"'\s>]+/gi },
  { name: 'CSS url()', pattern: /url\(\s*["']?(?:https?:)?\/\/[^"')]+/gi },
  { name: 'CSS @import', pattern: /@import\s+(?:url\()?\s*["']?(?:https?:)?\/\/[^"'\s)]+/gi },
  { name: 'fetch()', pattern: /fetch\(\s*["'`](?:https?:)?\/\//gi },
  { name: 'import()', pattern: /import\(\s*["'`](?:https?:)?\/\//gi },
  {
    name: 'Worker/WebSocket/EventSource',
    pattern: /new\s+(?:Worker|SharedWorker|WebSocket|EventSource)\(\s*["'`](?:https?:)?\/\//gi,
  },
  { name: 'script/link 标签', pattern: /<(?:script|link|img|iframe)[^>]+(?:src|href)\s*=\s*["'](?:https?:)?\/\//gi },
]

/** 变量间接请求：先把名字解析成字符串字面量，再看它是不是被用在会联网的调用里。 */
const INDIRECT_REQUEST_PATTERNS = [
  { name: 'fetch(变量)', pattern: /\bfetch\(\s*([A-Za-z_$][\w$]*)\s*[,)]/g },
  { name: 'import(变量)', pattern: /\bimport\(\s*([A-Za-z_$][\w$]*)\s*[,)]/g },
  {
    name: 'new Worker/WebSocket/EventSource(变量)',
    pattern: /new\s+(?:Worker|SharedWorker|WebSocket|EventSource)\(\s*([A-Za-z_$][\w$]*)\s*[,)]/g,
  },
  { name: '.src = 变量', pattern: /\.src\s*=\s*([A-Za-z_$][\w$]*)\s*[;,)}\]\s]/g },
  { name: '.href = 变量', pattern: /\.href\s*=\s*([A-Za-z_$][\w$]*)\s*[;,)}\]\s]/g },
  {
    name: 'XMLHttpRequest.open(…, 变量)',
    pattern: /\.open\(\s*["'][A-Z]+["']\s*,\s*([A-Za-z_$][\w$]*)\s*[,)]/g,
  },
]

/** `const name = "…"` 形式的字符串字面量赋值。 */
const ASSIGNMENT_PATTERN = /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(["'])((?:(?!\2).)*)\2/g

function isExternal(url) {
  return /^(?:https?:)?\/\//i.test(url)
}

/** 分析单个文本文件，返回 { requestViolations, unregistered, namespaces, libraryTexts }。 */
export function analyzeText(fileName, text) {
  const requestViolations = []
  const unregistered = []
  const namespaces = new Set()
  const libraryTexts = new Set()

  const lineOf = (index) => text.slice(0, index).split('\n').length

  // 1. 字面量请求
  for (const context of LITERAL_REQUEST_PATTERNS) {
    for (const match of text.matchAll(context.pattern)) {
      requestViolations.push({
        where: `${fileName}:${lineOf(match.index ?? 0)}`,
        kind: context.name,
        detail: match[0].slice(0, 120),
      })
    }
  }

  // 2. 变量间接请求：先收集同文件内的简单字符串字面量赋值
  const assignments = new Map()
  for (const match of text.matchAll(ASSIGNMENT_PATTERN)) {
    const [, name, , value] = match
    if (isExternal(value)) {
      assignments.set(name, { value, index: match.index ?? 0 })
    }
  }
  for (const context of INDIRECT_REQUEST_PATTERNS) {
    for (const match of text.matchAll(context.pattern)) {
      const name = match[1]
      const assigned = assignments.get(name)
      if (!assigned) {
        continue
      }
      requestViolations.push({
        where: `${fileName}:${lineOf(match.index ?? 0)}`,
        kind: `${context.name} → ${name} = ${assigned.value.slice(0, 120)}`,
        detail: match[0].slice(0, 120),
      })
    }
  }

  // 3. 其余外部字符串：命名空间与已确证文本必须完全相等才放行
  for (const match of text.matchAll(URL_PATTERN)) {
    const url = match[0]
    if (NAMESPACE_STRINGS.has(url)) {
      namespaces.add(url)
      continue
    }
    if (NON_REQUEST_STRINGS.has(url)) {
      libraryTexts.add(url)
      continue
    }
    unregistered.push({ where: `${fileName}:${lineOf(match.index ?? 0)}`, url })
  }

  return { requestViolations, unregistered, namespaces, libraryTexts }
}

/** 内置负例：必须被判为违规；正的样例必须不误报。 */
const SELF_TEST_CASES = [
  {
    name: '负例：变量里的 CDN 地址被 fetch',
    text: 'const address = "https://tailwindcss.com/audit.js";fetch(address)',
    expectViolation: true,
  },
  {
    name: '负例：相似域名（域名后接伪 TLD）被 fetch',
    text: 'const address = "https://tailwindcss.com.audit.invalid/audit.js";fetch(address)',
    expectViolation: true,
  },
  {
    name: '负例：命名空间相似地址（www.w3.org 下的脚本）被 fetch',
    text: 'const address = "http://www.w3.org/audit.js";fetch(address)',
    expectViolation: true,
  },
  {
    name: '负例：fetch 字面量',
    text: 'fetch("https://cdn.example.com/x.js")',
    expectViolation: true,
  },
  {
    name: '负例：协议相对地址',
    text: 'fetch("//cdn.example.com/x.js")',
    expectViolation: true,
  },
  {
    name: '负例：HTML script 外链',
    text: '<script src="https://cdn.example.com/x.js"></script>',
    expectViolation: true,
  },
  {
    name: '负例：CSS 网络字体',
    text: '@font-face { src: url(https://fonts.example.com/a.woff2); }',
    expectViolation: true,
  },
  {
    name: '负例：图片 src 变量',
    text: 'const icon = "https://cdn.example.com/i.png"; img.src = icon;',
    expectViolation: true,
  },
  {
    name: '正例：SVG 命名空间',
    text: 'const ns = "http://www.w3.org/2000/svg"; el.setAttribute("xmlns", ns)',
    expectViolation: false,
  },
  {
    name: '正例：站内相对接口',
    text: "fetch('/api/health').then((r) => r.json())",
    expectViolation: false,
  },
  {
    name: '正例：已确证的库内文本（Tailwind 官网地址只出现在注释字符串里）',
    text: 'console.warn("See https://tailwindcss.com for details")',
    expectViolation: false,
  },
  {
    name: '正例：命名空间字符串只交给 new URL 解析，不发起请求',
    text: 'const ns = "http://www.w3.org/2000/svg"; const parsed = new URL(ns)',
    expectViolation: false,
  },
]

function runSelfTest() {
  const failures = []
  for (const testCase of SELF_TEST_CASES) {
    const result = analyzeText('<内置样例>', testCase.text)
    const flagged = result.requestViolations.length > 0 || result.unregistered.length > 0
    if (flagged !== testCase.expectViolation) {
      failures.push(
        `${testCase.name}：期望${testCase.expectViolation ? '违规' : '通过'}，实际${flagged ? '违规' : '通过'}`,
      )
    }
  }
  if (failures.length > 0) {
    console.error('[离线检查] 内置负例自检失败：')
    for (const item of failures) {
      console.error(`  - ${item}`)
    }
    return false
  }
  console.log(`[离线检查] 内置负例自检通过：${SELF_TEST_CASES.length} 条（含 8 条必须报错的负例）`)
  return true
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
  const selfTestOk = runSelfTest()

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

  const requestViolations = []
  const unregistered = []
  const namespaces = new Set()
  const libraryTexts = new Set()

  for (const file of files) {
    const relative = path.relative(DIST, file).replace(/\\/g, '/')
    const text = await readFile(file, 'utf8')
    const result = analyzeText(relative, text)
    requestViolations.push(...result.requestViolations)
    unregistered.push(...result.unregistered)
    for (const item of result.namespaces) {
      namespaces.add(item)
    }
    for (const item of result.libraryTexts) {
      libraryTexts.add(item)
    }
  }

  console.log(`[离线检查] 已扫描 ${files.length} 个构建文本文件：${DIST}`)
  console.log('[离线检查] 覆盖范围：静态=dist 中的文本文件（字面量请求 + 同文件简单变量解析）；运行时见 npm run e2e 的零外部请求断言')
  console.log(`[离线检查] 请求上下文违规（字面量 + 变量间接）：${requestViolations.length} 处`)
  console.log(`[离线检查] 未登记的外部字符串：${unregistered.length} 处`)
  console.log(`[离线检查] 放行的命名空间：${namespaces.size} 个；放行的库内文本：${libraryTexts.size} 个（均为完全匹配）`)

  if (namespaces.size > 0) {
    console.log('[离线检查] 放行的命名空间（完全匹配）：')
    for (const url of [...namespaces].sort()) {
      console.log(`  - ${url}`)
    }
  }
  if (libraryTexts.size > 0) {
    console.log('[离线检查] 放行的库内文本（完全匹配，已写明来源）：')
    for (const url of [...libraryTexts].sort()) {
      console.log(`  - ${url}（${NON_REQUEST_STRINGS.get(url)}）`)
    }
  }

  if (requestViolations.length > 0) {
    console.error('[离线检查] 失败：发现会请求外部网络的写法：')
    for (const item of requestViolations) {
      console.error(`  - ${item.where}｜${item.kind}｜${item.detail}`)
    }
  }
  if (unregistered.length > 0) {
    console.error('[离线检查] 失败：发现未登记的外部字符串，需要人工确认它不会被请求：')
    for (const item of unregistered) {
      console.error(`  - ${item.where}｜${item.url}`)
    }
    console.error('[离线检查] 确认安全后，把它按“完全相等”加到 NAMESPACE_STRINGS 或 NON_REQUEST_STRINGS 并写明来源。')
  }

  if (!selfTestOk || requestViolations.length > 0 || unregistered.length > 0) {
    process.exit(1)
  }

  console.log('[离线检查] 通过：构建产物里没有任何外部网络请求。')
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  await main()
}
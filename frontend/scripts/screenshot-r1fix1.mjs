// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R1-fix1
// 用系统自带 Edge（Playwright channel="msedge"）截图，并在截图前向页面注入时间标签。
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { chromium } from 'playwright'

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const projectRoot = path.resolve(scriptDir, '../..')
const outputDir = path.join(projectRoot, 'docs', 'screenshots', 'R1-fix1')
const baseUrl = process.env.PATHLAB_BASE_URL ?? 'http://127.0.0.1:8000'
const round = 'R1-fix1'
const viewport = { width: 1366, height: 768 }

function timestamp() {
  const now = new Date()
  const pad = (value) => String(value).padStart(2, '0')
  const date = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`
  const time = `${pad(now.getHours())}${pad(now.getMinutes())}`
  return {
    file: `${date}-${time}`,
    label: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`,
  }
}

async function injectLabel(page, text) {
  await page.evaluate((labelText) => {
    const existing = document.getElementById('pathlab-screenshot-label')
    if (existing) existing.remove()
    const label = document.createElement('div')
    label.id = 'pathlab-screenshot-label'
    label.textContent = labelText
    label.style.cssText = [
      'position:fixed',
      'right:16px',
      'bottom:16px',
      'z-index:2147483647',
      'padding:6px 10px',
      'border-radius:6px',
      'background:rgba(31,35,40,0.62)',
      'color:#fff',
      'font:14px/1.4 "Microsoft YaHei",sans-serif',
      'pointer-events:none',
    ].join(';')
    document.body.appendChild(label)
  }, text)
}

async function main() {
  await mkdir(outputDir, { recursive: true })
  const browser = await chromium.launch({ channel: 'msedge', headless: true })
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 })
  const blocked = []
  const pageErrors = []

  await context.route('**/*', (route) => {
    const url = new URL(route.request().url())
    const local = url.protocol === 'data:' || url.protocol === 'blob:' ||
      ['127.0.0.1', 'localhost'].includes(url.hostname)
    if (local) {
      return route.continue()
    }
    blocked.push(route.request().url())
    return route.abort()
  })

  const page = await context.newPage()
  page.on('pageerror', (error) => pageErrors.push(error.message))

  const stamp = timestamp()
  await page.goto(`${baseUrl}/docs`, { waitUntil: 'networkidle' })
  await page.waitForSelector('.swagger-ui .info', { timeout: 15000 })
  await page.waitForSelector('.swagger-ui .opblock', { timeout: 15000 })
  await injectLabel(page, `PathLab · ${round} · ${stamp.label}`)
  const docsPath = path.join(outputDir, `docs_1366x768_${stamp.file}.png`)
  await page.screenshot({ path: docsPath })

  const healthPage = await context.newPage()
  healthPage.on('pageerror', (error) => pageErrors.push(error.message))
  await healthPage.goto(`${baseUrl}/api/health`, { waitUntil: 'networkidle' })
  const healthText = await healthPage.textContent('body')
  await injectLabel(healthPage, `PathLab · ${round} · ${stamp.label}`)
  const healthPath = path.join(outputDir, `health_1366x768_${stamp.file}.png`)
  await healthPage.screenshot({ path: healthPath })

  await browser.close()

  console.log(`docs: ${docsPath}`)
  console.log(`health: ${healthPath}`)
  console.log(`health_response: ${healthText?.trim()}`)
  console.log(`blocked_external_requests: ${JSON.stringify(blocked)}`)
  console.log(`page_errors: ${JSON.stringify(pageErrors)}`)

  if (blocked.length > 0) {
    throw new Error(`页面尝试加载了外部资源：${blocked.join(', ')}`)
  }
  if (pageErrors.length > 0) {
    throw new Error(`页面脚本报错：${pageErrors.join('; ')}`)
  }
}

await main()

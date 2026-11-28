// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R7-fix1
// R7-fix1 生产预览自查：先 npm run build，再用 vite preview 检查坏锚点与开发专用页面。
import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: '.',
  testMatch: /r7-fix1\.prod\.check\.ts/,
  fullyParallel: false,
  workers: 1,
  timeout: 120_000,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4174',
    channel: 'msedge',
    headless: true,
    viewport: { width: 1366, height: 768 },
  },
  webServer: {
    command: 'npm run preview -- --port 4174 --strictPort',
    cwd: '../..',
    url: 'http://localhost:4174',
    reuseExistingServer: false,
    timeout: 120_000,
  },
})
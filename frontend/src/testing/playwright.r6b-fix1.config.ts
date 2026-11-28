// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R6B-fix1
// R6B-fix1 专用 Playwright 配置：只启动前端；教学页使用预设示例，关闭后端也能运行。
import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: '.',
  testMatch: /r6b-fix1\.(check\.)?screenshot\.ts/,
  fullyParallel: false,
  workers: 1,
  timeout: 240_000,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:5173',
    channel: 'msedge',
    headless: true,
    viewport: { width: 1366, height: 768 },
  },
  webServer: {
    command: 'npm run dev',
    cwd: '../..',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
    timeout: 120_000,
  },
})
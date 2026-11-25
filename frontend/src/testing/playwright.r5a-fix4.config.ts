// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-25，R5A-fix4
// R5A-fix4 专用 Playwright 配置：验证“教学示意”标签与卡片/叠层不重叠。
import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: '.',
  testMatch: /r5a-fix4\.(check\.)?screenshot\.ts/,
  fullyParallel: false,
  workers: 1,
  timeout: 180_000,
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
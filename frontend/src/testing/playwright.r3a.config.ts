// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R3A-fix1
// R3A 专用的 Playwright 配置，放在本轮允许修改的 frontend/src/ 下；
// 不替代根目录的 playwright.config.ts（R2 的脚本仍用它）。
import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: '.',
  testMatch: /.*\.screenshot\.ts/,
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
  webServer: [
    {
      // 相对配置文件所在目录：../../ = frontend
      command: 'npm run dev',
      cwd: '../..',
      url: 'http://localhost:5173',
      reuseExistingServer: true,
      timeout: 120_000,
    },
    {
      // 相对配置文件所在目录：../../../ = 项目根目录
      command:
        'backend\\.venv\\Scripts\\python.exe -m uvicorn app.main:app --app-dir backend --port 8000',
      cwd: '../../..',
      url: 'http://127.0.0.1:8000/api/health',
      reuseExistingServer: true,
      timeout: 120_000,
    },
  ],
})
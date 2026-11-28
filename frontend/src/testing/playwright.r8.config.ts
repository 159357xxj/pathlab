// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R8
// R8 专用 Playwright 配置：baseURL 指向后端 8000，由后端同时托管前端构建产物，
// 与 start.bat 启动的版本完全一致（同一个 uvicorn 命令）。
import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: '.',
  testMatch: /r8\.(smoke|screenshot)\.ts/,
  fullyParallel: false,
  workers: 1,
  timeout: 300_000,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:8000',
    channel: 'msedge',
    headless: true,
    viewport: { width: 1366, height: 768 },
  },
  webServer: {
    command:
      'backend\\.venv\\Scripts\\python.exe -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000',
    cwd: '../../..',
    url: 'http://127.0.0.1:8000/api/health',
    reuseExistingServer: true,
    timeout: 120_000,
  },
})
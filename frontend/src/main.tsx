// 补充注释：DeepSeek Harness，2026-11-21，R0补记；修改：R7-fix1 2026-11-28
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { ErrorBoundary } from './components/layout/ErrorBoundary.tsx'

// 最外层再包一层错误边界：连布局、导航或路由本身崩溃时也有中文提示、
// 回首页和固定免责声明，不会只剩一片白屏。
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary fullPage>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
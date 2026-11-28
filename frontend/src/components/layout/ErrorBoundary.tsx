// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R7；修改：R7-fix1 2026-11-28
/**
 * 错误边界。两种用法：
 * - 默认（页面级）：放在 AppLayout 的 <main> 里，页面组件崩溃时保留导航和页脚。
 * - fullPage（整站级）：放在 main.tsx 里包住 App；导航、布局本身崩溃时兜底，
 *   自己画一个最小的整页，仍然给出中文提示、回首页按钮和原文免责声明。
 *
 * fullPage 版本不能用 react-router 的 Link（外层可能连 Router 都没挂起来），
 * 所以回首页用普通 <a href="/">，刷新页面也保留。
 */
import { CircleAlert } from 'lucide-react'
import type { ErrorInfo, ReactNode } from 'react'
import { Component } from 'react'
import { Link } from 'react-router'

import { buttonStyles, Card } from '../ui'

export const DISCLAIMER_TEXT = '检测结果仅用于教学与辅助分析，不代表盲道安全可通行。'

interface ErrorBoundaryProps {
  children: ReactNode
  /** 整站兜底：不依赖 Router，自带页脚免责声明。 */
  fullPage?: boolean
}

interface ErrorBoundaryState {
  error: Error | null
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // 只在控制台留痕，方便演示时排查；不把技术细节展示给课堂上的学生。
    console.error('[PathLab] 页面组件出错：', error, info.componentStack)
  }

  private handleReload = () => {
    window.location.reload()
  }

  private renderFallbackBody(testId: string) {
    return (
      <Card
        className="mx-auto mt-8 w-full max-w-xl p-6"
        data-testid={testId}
        data-error-scope={this.props.fullPage ? 'app' : 'page'}
      >
        <div role="alert" className="flex items-start gap-3">
          <CircleAlert className="mt-0.5 size-6 shrink-0 text-suspected" aria-hidden="true" />
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-primary">页面出错了</h1>
            <p className="mt-2 text-sm leading-relaxed text-secondary">
              这一页的某个组件没有正常显示。可以回到首页重新开始，或刷新页面再试一次；
              预设示例和教学内容都保存在本地，不受影响。
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {this.props.fullPage ? (
                <a href="/" className={buttonStyles('primary', 'md')}>
                  回到首页
                </a>
              ) : (
                <Link to="/" className={buttonStyles('primary', 'md')}>
                  回到首页
                </Link>
              )}
              <button
                type="button"
                onClick={this.handleReload}
                className={buttonStyles('secondary', 'md')}
              >
                刷新页面
              </button>
            </div>
          </div>
        </div>
      </Card>
    )
  }

  render() {
    if (!this.state.error) {
      return this.props.children
    }

    if (!this.props.fullPage) {
      return this.renderFallbackBody('error-boundary')
    }

    // 整页兜底：外层节点和样式都自己给，不依赖已经被打碎的布局。
    return (
      <div className="flex min-h-svh flex-col bg-page text-primary">
        <header className="border-b border-line bg-surface px-4 py-4">
          <p className="mx-auto w-full max-w-[1280px] text-lg font-bold text-primary">
            PathLab
          </p>
        </header>
        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 pb-28 pt-6">
          {this.renderFallbackBody('error-boundary-app')}
        </main>
        <footer className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-panel px-4 py-3 text-center text-sm text-secondary">
          {DISCLAIMER_TEXT}
        </footer>
      </div>
    )
  }
}
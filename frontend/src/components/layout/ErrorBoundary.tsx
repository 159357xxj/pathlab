// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R7
/**
 * 页面级错误边界：任何一个页面组件崩溃时显示可读的提示和“回到首页”，
 * 而不是让整页变成白屏。导航、页脚和固定免责声明仍然保留，用户可以继续换页。
 */
import { CircleAlert } from 'lucide-react'
import type { ErrorInfo, ReactNode } from 'react'
import { Component } from 'react'
import { Link } from 'react-router'

import { buttonStyles, Card } from '../ui'

interface ErrorBoundaryProps {
  children: ReactNode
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
    // 只在控制台留痕，方便演示时排查；不把错误信息展示给课堂上的学生。
    console.error('[PathLab] 页面组件出错：', error, info.componentStack)
  }

  private handleReload = () => {
    window.location.reload()
  }

  render() {
    if (!this.state.error) {
      return this.props.children
    }

    return (
      <Card className="mx-auto mt-8 w-full max-w-xl p-6" data-testid="error-boundary">
        <div role="alert" className="flex items-start gap-3">
          <CircleAlert className="mt-0.5 size-6 shrink-0 text-suspected" aria-hidden="true" />
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-primary">页面出错了</h1>
            <p className="mt-2 text-sm leading-relaxed text-secondary">
              这一页的某个组件没有正常显示。可以回到首页重新开始，或刷新页面再试一次；
              预设示例和教学内容都保存在本地，不受影响。
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link to="/" className={buttonStyles('primary', 'md')}>
                回到首页
              </Link>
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
}
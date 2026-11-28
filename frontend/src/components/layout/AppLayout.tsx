// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2；修改：R2-fix1 2026-11-21；修改：R4B 2026-11-23；修改：R7 2026-11-28
import { useEffect } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'

import { cn } from '../../lib/cn'
import { BackendStatus } from './BackendStatus'
import { ErrorBoundary } from './ErrorBoundary'
import { Logo } from './Logo'

const NAV_ITEMS = [
  { to: '/', label: '首页', end: true },
  { to: '/detect', label: '盲道检测' },
  { to: '/learn', label: '原理教学' },
  { to: '/about', label: '网站说明' },
]

const PAGE_TITLES: Record<string, string> = {
  '/': '盲道障碍识别与 YOLO 教学',
  '/detect': '盲道检测',
  '/practice': '先猜后看练习',
  '/learn': '原理教学',
  '/about': '网站说明',
  '/styleguide': '组件展示',
  ...(import.meta.env.DEV ? { '/author': '示例制作工具' } : {}),
}

export function AppLayout() {
  const { pathname, hash } = useLocation()

  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
      return
    }
    const id = decodeURIComponent(hash.slice(1))
    let frame = window.requestAnimationFrame(() => {
      frame = window.requestAnimationFrame(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'instant', block: 'start' })
      })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [pathname, hash])

  useEffect(() => {
    const pageTitle = PAGE_TITLES[pathname]
    document.title = pageTitle
      ? `${pageTitle} · PathLab`
      : pathname === '/'
        ? 'PathLab'
        : '页面不存在 · PathLab'
  }, [pathname])

  return (
    <div className="flex min-h-svh flex-col bg-page text-primary">
      <header className="sticky top-0 z-40 border-b border-line bg-surface">
        <div className="mx-auto flex w-full max-w-[1280px] flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 md:h-16 md:flex-nowrap md:px-8 md:py-0">
          <Logo />
          <nav aria-label="主导航" className="order-3 w-full overflow-x-auto md:order-none md:w-auto">
            <ul className="flex items-center gap-1">
              {NAV_ITEMS.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      cn(
                        'inline-flex whitespace-nowrap rounded-pill px-3 py-2 text-sm transition-colors duration-150',
                        isActive
                          ? 'bg-brand-soft font-semibold text-brand-ink'
                          : 'text-secondary hover:bg-panel hover:text-primary',
                      )
                    }
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className="ml-auto">
            <BackendStatus />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 pb-28 pt-8 md:px-8">
        {/* 换页时用 pathname 做 key，上一页的错误状态不会跟到新页面。 */}
        <ErrorBoundary key={pathname}>
          <Outlet />
        </ErrorBoundary>
      </main>

      <footer className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-panel px-4 py-3 text-center text-sm text-secondary">
        检测结果仅用于教学与辅助分析，不代表盲道安全可通行。
      </footer>
    </div>
  )
}

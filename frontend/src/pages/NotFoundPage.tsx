// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2；修改：R2-fix1 2026-11-21
import { CircleQuestionMark } from 'lucide-react'
import { Link } from 'react-router'

import { buttonStyles } from '../components/ui'

export function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
      <span className="flex size-16 items-center justify-center rounded-pill bg-brand-soft text-brand-ink">
        <CircleQuestionMark className="size-8" aria-hidden="true" />
      </span>
      <p className="mt-6 text-3xl font-extrabold text-primary">404</p>
      <h1 className="mt-1 text-xl font-bold text-primary">这个页面不存在</h1>
      <p className="mt-2 max-w-md text-sm text-secondary">
        可能链接写错了，或者页面还在后续轮次里。回到首页重新开始吧。
      </p>
      <Link to="/" className={buttonStyles('primary', 'md', 'mt-6')}>
        回到首页
      </Link>
    </div>
  )
}

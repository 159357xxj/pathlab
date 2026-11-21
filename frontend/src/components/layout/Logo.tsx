// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2；修改：R2-fix1 2026-11-21
import { Link } from 'react-router'

export function Logo() {
  return (
    <Link
      to="/"
      aria-label="PathLab 首页"
      className="inline-flex items-center gap-2 rounded-control py-1 text-primary"
    >
      <span className="flex size-8 items-center justify-center rounded-control bg-brand">
        <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
          <g fill="currentColor">
            <circle cx="5" cy="5" r="2.2" />
            <circle cx="12" cy="5" r="2.2" />
            <circle cx="19" cy="5" r="2.2" />
            <circle cx="5" cy="12" r="2.2" />
            <circle cx="12" cy="12" r="2.2" />
            <circle cx="19" cy="12" r="2.2" />
            <circle cx="5" cy="19" r="2.2" />
            <circle cx="12" cy="19" r="2.2" />
            <circle cx="19" cy="19" r="2.2" />
          </g>
        </svg>
      </span>
      <span className="text-lg font-bold tracking-tight">PathLab</span>
    </Link>
  )
}

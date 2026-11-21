// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2
import { ArrowRight, Info } from 'lucide-react'
import { Link } from 'react-router'

import { Button, Card, DemoTag, ProgressBar, ResultBadge, buttonStyles } from '../components/ui'

const options = [
  { label: '画得对', selected: false },
  { label: '框的位置偏了', selected: true },
  { label: '类别认错了', selected: false },
  { label: '这里根本没有障碍物', selected: false },
]

export function PracticePage() {
  return (
    <div className="mx-auto max-w-3xl">
      <header className="mb-6">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-medium text-brand-ink">练习模式</p>
          <DemoTag text="界面样例" />
        </div>
        <h1 className="mt-1 text-2xl font-bold text-primary">先猜后看练习</h1>
        <p className="mt-1 text-sm text-secondary">
          先自己判断检测框和占用情况，再揭晓 AI 的结果与标准答案。
        </p>
      </header>

      <Card>
        <div className="flex items-center justify-between gap-4">
          <p className="text-sm font-semibold text-primary">第 2 / 6 题</p>
          <span className="text-sm text-muted">这一题：检测框</span>
        </div>
        <ProgressBar className="mt-3" value={2} max={6} />

        <h2 className="mt-6 text-lg font-semibold text-primary">你觉得这个框画得对吗？</h2>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {options.map((option) => (
            <button
              key={option.label}
              type="button"
              aria-pressed={option.selected}
              className={[
                'flex min-h-12 items-center justify-between gap-3 rounded-control border px-4 text-left text-sm transition-colors',
                option.selected
                  ? 'border-brand bg-brand-soft font-semibold text-primary'
                  : 'border-line bg-surface text-secondary hover:bg-surface-hover hover:text-primary',
              ].join(' ')}
            >
              {option.label}
              {option.selected && (
                <span className="text-sm font-medium text-brand-ink">已选</span>
              )}
            </button>
          ))}
        </div>

        <div className="mt-8 border-t border-line pt-6">
          <h3 className="text-sm font-semibold text-primary">揭晓答案</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <div className="rounded-control bg-panel p-4">
              <p className="text-sm text-secondary">你的选择</p>
              <p className="mt-1 font-semibold text-primary">框的位置偏了</p>
              <ResultBadge className="mt-2" correct />
            </div>
            <div className="rounded-control bg-panel p-4">
              <p className="text-sm text-secondary">AI 的结果</p>
              <p className="mt-1 font-semibold text-primary">画得对</p>
              <ResultBadge className="mt-2" correct={false} />
            </div>
            <div className="rounded-control bg-panel p-4">
              <p className="text-sm text-secondary">标准答案</p>
              <p className="mt-1 font-semibold text-primary">框的位置偏了</p>
              <span className="mt-2 inline-flex text-sm text-muted">IoU = 0.42</span>
            </div>
          </div>

          <div className="mt-4 flex items-start gap-3 rounded-control bg-clear-soft p-4 text-sm text-clear">
            <Info className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">这次你比 AI 判断得更准！</p>
              <p className="mt-1 text-secondary">
                标准答案认为框的位置偏了，AI 却给出了很高的置信度。可以对照 IoU
                看看两个框差在哪里。
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <Link to="/learn#iou" className="text-sm font-semibold text-brand-ink hover:underline">
              去 IoU 量尺看看
            </Link>
            <Button disabled>
              下一题
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </Card>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          此页为界面样例，练习功能将在 R5B 实现。
        </p>
        <Link to="/detect" className={buttonStyles('text', 'md')}>
          回到检测页
        </Link>
      </div>
    </div>
  )
}

// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2；修改：R2-fix1 2026-11-21
import { ArrowRight, Info } from 'lucide-react'
import { Link } from 'react-router'

import { Button, Card, DemoTag, ProgressBar, ResultBadge, buttonStyles } from '../components/ui'
import practiceSample from '../content/practiceSample.json'

export function PracticePage() {
  const { sample } = practiceSample
  const { reveal, feedback } = sample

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
          <p className="text-sm font-semibold text-primary">
            第 {sample.questionIndex} / {sample.questionCount} 题
          </p>
          <span className="text-sm text-muted">这一题：{sample.questionKind}</span>
        </div>
        <ProgressBar
          className="mt-3"
          value={sample.questionIndex}
          max={sample.questionCount}
        />

        <h2 className="mt-6 text-lg font-semibold text-primary">{sample.question}</h2>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {sample.options.map((option) => (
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
              <p className="mt-1 font-semibold text-primary">{reveal.userChoice}</p>
              <ResultBadge className="mt-2" correct={reveal.userCorrect} />
            </div>
            <div className="rounded-control bg-panel p-4">
              <p className="text-sm text-secondary">AI 的结果</p>
              <p className="mt-1 font-semibold text-primary">{reveal.aiResult}</p>
              <ResultBadge className="mt-2" correct={reveal.aiCorrect} />
            </div>
            <div className="rounded-control bg-panel p-4">
              <p className="text-sm text-secondary">标准答案</p>
              <p className="mt-1 font-semibold text-primary">{reveal.standardAnswer}</p>
              <span className="mt-2 inline-flex text-sm text-muted">IoU = {reveal.iou.toFixed(2)}</span>
            </div>
          </div>

          <div className="mt-4 flex items-start gap-3 rounded-control bg-clear-soft p-4 text-sm text-clear-ink">
            <Info className="mt-1 size-5 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">{feedback.title}</p>
              <p className="mt-1 text-secondary">{feedback.body}</p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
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
        <p className="text-sm text-muted">{sample.note}</p>
        <Link to="/detect" className={buttonStyles('text', 'md')}>
          回到检测页
        </Link>
      </div>
    </div>
  )
}

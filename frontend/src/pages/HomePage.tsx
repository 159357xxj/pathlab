// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2；修改：R2-fix1 2026-11-21；修改：R4A 2026-11-22；修改：R5B 2026-11-25；修改：R7 2026-11-28
import { ArrowRight, GraduationCap, MousePointerClick, ScanLine } from 'lucide-react'
import { Link } from 'react-router'

import { FeaturedSampleCard } from '../components/home/FeaturedSampleCard'
import { Card, buttonStyles } from '../components/ui'

const steps = [
  { number: '①', title: '看见问题', text: '选一张校园盲道照片，手动圈出盲道区域。' },
  { number: '②', title: '分析结果', text: '看 AI 框出了什么，判断每个目标是否占用盲道。' },
  { number: '③', title: '理解原理', text: '用置信度、IoU 和分步讲解看懂检测过程。' },
  { number: '④', title: '交互验证', text: '先猜后看，再用小测验检查自己是否真的懂了。' },
]

const features = [
  {
    icon: ScanLine,
    title: '盲道检测',
    text: '上传照片、圈出盲道、运行检测，得到疑似占用、需人工复核、未占用或未判定的结果。',
    to: '/detect',
    action: '去检测',
  },
  {
    icon: MousePointerClick,
    title: '先猜后看',
    text: '先自己判断框和占用情况，再揭晓 AI 的结果与标准答案，看看谁更准。',
    to: '/practice?featured=1',
    action: '去练习',
  },
  {
    icon: GraduationCap,
    title: '原理教学',
    text: '从检测框、类别、置信度讲到 IoU 和常见错误，一节一节理解 YOLO。',
    to: '/learn',
    action: '去学习',
  },
]

export function HomePage() {
  return (
    <div className="space-y-16">
      <section className="grid items-center gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12">
        <div>
          <p className="inline-flex items-center rounded-pill bg-brand-soft px-3 py-1 text-sm font-medium text-brand-ink">
            盲道 × 目标检测 · 教学演示
          </p>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-primary">
            看见盲道上的问题，
            <br className="hidden sm:block" />
            理解 AI 怎么看
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-secondary">
            上传一张校园盲道照片，圈出盲道，看 YOLO11n
            找到了什么，再用练习和讲解弄懂它为什么这样判断。
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link to="/detect" className={buttonStyles('primary', 'lg')}>
              开始检测
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link to="/practice?featured=1" className={buttonStyles('secondary', 'lg')}>
              先猜后看练习
            </Link>
            <Link to="/learn" className={buttonStyles('text', 'lg')}>
              学习原理
            </Link>
          </div>
          <p className="mt-6 text-sm text-muted">
            不需要账号，不保存照片和成绩；没有后端也可以先用预设示例体验。
          </p>
        </div>
        <FeaturedSampleCard />
      </section>

      <section aria-labelledby="flow-title">
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <h2 id="flow-title" className="text-xl font-bold text-primary">
              一次完整的学习流程
            </h2>
            <p className="mt-1 text-sm text-secondary">四步走完，从看到问题到验证自己。</p>
          </div>
        </div>
        <Card padded={false} className="overflow-hidden">
          <ol className="grid sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step, index) => (
              <li
                key={step.title}
                className={[
                  'p-6',
                  index < steps.length - 1 ? 'border-b border-line sm:border-b-0 sm:border-r' : '',
                  index === 1 ? 'sm:border-r-0 lg:border-r' : '',
                  index < 2 ? 'lg:border-b-0' : '',
                ].join(' ')}
              >
                <div className="flex items-center gap-2">
                  <span className="flex size-8 items-center justify-center rounded-pill bg-brand-soft text-lg font-bold text-brand-ink">
                    {step.number}
                  </span>
                  <span className="font-semibold text-primary">{step.title}</span>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-secondary">{step.text}</p>
              </li>
            ))}
          </ol>
        </Card>
      </section>

      <section aria-labelledby="features-title">
        <h2 id="features-title" className="text-xl font-bold text-primary">
          三件事，在同一个网站里完成
        </h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {features.map((feature) => {
            const Icon = feature.icon
            return (
              <Card key={feature.title} className="flex flex-col">
                <span className="flex size-11 items-center justify-center rounded-control bg-brand-soft text-brand-ink">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-lg font-semibold text-primary">{feature.title}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-secondary">{feature.text}</p>
                <Link
                  to={feature.to}
                  className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-ink hover:underline"
                >
                  {feature.action}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </Card>
            )
          })}
        </div>
      </section>

      <p className="pb-2 text-center text-sm text-muted">本网站用于教学，不是导盲工具。</p>
    </div>
  )
}

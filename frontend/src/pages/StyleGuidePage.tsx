// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2；修改：R2-fix1 2026-11-21
import { Info } from 'lucide-react'
import { useState } from 'react'

import {
  Button,
  Card,
  DemoTag,
  EmptyState,
  Popover,
  ProgressBar,
  ResultBadge,
  SegmentedControl,
  Slider,
  StatusBadge,
  Stepper,
  Switch,
  Toast,
  type ToastTone,
} from '../components/ui'
import { OCCUPANCY_STATUSES } from '../lib/status'
import { CONF_FLOOR, DEFAULT_DISPLAY_THRESHOLD } from '../config/detection'

export function StyleGuidePage() {
  const [slider, setSlider] = useState(DEFAULT_DISPLAY_THRESHOLD)
  const [enabled, setEnabled] = useState(true)
  const [segment, setSegment] = useState('suspected')
  const [toast, setToast] = useState<{ tone: ToastTone; title: string; body: string } | null>(null)

  return (
    <div className="space-y-8">
      <header>
        <p className="text-sm font-medium text-brand-ink">仅开发模式可见</p>
        <h1 className="mt-1 text-2xl font-bold text-primary">组件展示</h1>
        <p className="mt-1 text-sm text-secondary">
          R2 设计系统的按钮、徽章、表单控件和反馈组件。正式页面只使用这些通用组件。
        </p>
      </header>

      <section aria-labelledby="buttons-title">
        <h2 id="buttons-title" className="text-xl font-bold text-primary">
          按钮 Button
        </h2>
        <Card className="mt-3 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Button>主按钮</Button>
            <Button variant="secondary">次按钮</Button>
            <Button variant="text">文字按钮</Button>
            <Button disabled>禁用</Button>
            <Button loading>加载中</Button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button size="lg">大号主按钮</Button>
            <Button variant="secondary" size="lg">
              大号次按钮
            </Button>
            <Button variant="text" size="lg">
              大号文字按钮
            </Button>
          </div>
        </Card>
      </section>

      <section aria-labelledby="badges-title">
        <h2 id="badges-title" className="text-xl font-bold text-primary">
          徽章 Badge
        </h2>
        <Card className="mt-3 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {OCCUPANCY_STATUSES.map((status) => (
              <StatusBadge key={status} status={status} />
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ResultBadge correct />
            <ResultBadge correct={false} />
            <DemoTag />
            <DemoTag text="界面样例" />
          </div>
        </Card>
      </section>

      <section aria-labelledby="controls-title">
        <h2 id="controls-title" className="text-xl font-bold text-primary">
          表单与控件
        </h2>
        <Card className="mt-3 grid gap-8 md:grid-cols-2">
          <Slider
            label="置信度阈值"
            value={slider}
            min={CONF_FLOOR}
            max={0.95}
            step={0.01}
            onChange={setSlider}
            help="滑块只筛选同一次推理的结果，不会重新运行模型；本次没检出的物体，调低阈值也不会出现。"
          />
          <div className="space-y-4">
            <Switch
              checked={enabled}
              onChange={setEnabled}
              label="显示检测框"
              description="关闭后只保留图片和盲道区域。"
            />
            <Switch
              checked={false}
              onChange={() => undefined}
              label="禁用开关"
              disabled
            />
          </div>
          <div>
            <p className="mb-2 text-sm font-medium text-primary">分段控件 SegmentedControl</p>
            <SegmentedControl
              label="状态筛选"
              value={segment}
              onChange={setSegment}
              options={[
                { value: 'suspected', label: '疑似占用' },
                { value: 'review', label: '需复核' },
                { value: 'clear', label: '未占用' },
              ]}
            />
          </div>
          <div>
            <p className="mb-2 text-sm font-medium text-primary">进度 ProgressBar</p>
            <ProgressBar label="练习进度" value={4} max={6} showValue />
          </div>
        </Card>
      </section>

      <section aria-labelledby="feedback-title">
        <h2 id="feedback-title" className="text-xl font-bold text-primary">
          反馈与浮层
        </h2>
        <Card className="mt-3 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="secondary"
              onClick={() =>
                setToast({ tone: 'success', title: '已保存', body: '成功提示会在 3 秒后自动消失。' })
              }
            >
              成功 Toast
            </Button>
            <Button
              variant="secondary"
              onClick={() =>
                setToast({
                  tone: 'error',
                  title: '检测失败',
                  body: '错误提示不会自动消失，需要手动关闭。',
                })
              }
            >
              错误 Toast
            </Button>
            <Button variant="secondary" onClick={() => setToast(null)}>
              关闭 Toast
            </Button>
            <Popover triggerLabel="打开 Popover" title="什么是 IoU？">
              IoU 是交集面积除以并集面积，用来衡量两个框的重合程度。
            </Popover>
          </div>

          <div className="rounded-control border border-dashed border-line bg-panel/40">
            <EmptyState
              icon={Info}
              title="空状态"
              description="这里还没有内容。可以上传一张图片，或先试试示例。"
              action={<Button size="md">试试示例</Button>}
            />
          </div>
        </Card>
      </section>

      <section aria-labelledby="step-title">
        <h2 id="step-title" className="text-xl font-bold text-primary">
          步骤 Stepper
        </h2>
        <Card className="mt-3">
          <Stepper steps={['图片', '盲道', '检测']} current={1} />
          <p className="mt-4 text-sm text-secondary">
            当前步骤用黄色高亮，已完成的步骤用绿色提示。
          </p>
        </Card>
      </section>

      {toast && (
        <Toast tone={toast.tone} title={toast.title} onClose={() => setToast(null)}>
          {toast.body}
        </Toast>
      )}
    </div>
  )
}

// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2
import { Image as ImageIcon, Pencil, Trash, Undo2, Upload } from 'lucide-react'

import {
  Button,
  Card,
  EmptyState,
  Slider,
  StatusBadge,
  Stepper,
  Switch,
} from '../components/ui'
import { OCCUPANCY_STATUSES } from '../lib/status'

export function DetectPage() {
  return (
    <div>
      <header className="mb-6">
        <p className="text-sm font-medium text-brand-ink">应用模式</p>
        <h1 className="mt-1 text-2xl font-bold text-primary">盲道检测</h1>
        <p className="mt-1 text-sm text-secondary">
          上传照片，圈出盲道，看模型检出什么，再结合规则判断占用状态。
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section aria-label="图片画布" className="space-y-3">
          <Card padded={false} className="p-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" size="md" disabled>
                <Upload className="size-4" aria-hidden="true" />
                上传图片
              </Button>
              <Button variant="secondary" size="md" disabled>
                选择示例
              </Button>
              <span className="mx-1 hidden h-6 w-px bg-line sm:block" aria-hidden="true" />
              <Button variant="secondary" size="md" disabled>
                <Pencil className="size-4" aria-hidden="true" />
                画盲道
              </Button>
              <Button variant="secondary" size="md" disabled>
                完成
              </Button>
              <Button variant="text" size="md" disabled>
                <Undo2 className="size-4" aria-hidden="true" />
                撤销
              </Button>
              <Button variant="text" size="md" disabled>
                <Trash className="size-4" aria-hidden="true" />
                清除
              </Button>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-line pt-3">
              <Switch checked onChange={() => undefined} label="显示检测框" disabled />
              <Switch checked onChange={() => undefined} label="显示盲道区域" disabled />
              <Switch checked={false} onChange={() => undefined} label="显示接地点" disabled />
            </div>
          </Card>

          <Card
            padded={false}
            className="flex min-h-[480px] items-center justify-center border-dashed bg-panel/40"
          >
            <EmptyState
              icon={ImageIcon}
              title="还没有图片"
              description="上传一张盲道照片，或先试试示例。"
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <Button disabled>
                    <Upload className="size-4" aria-hidden="true" />
                    上传图片
                  </Button>
                  <Button variant="secondary" disabled>
                    选择示例
                  </Button>
                </div>
              }
            />
          </Card>
        </section>

        <aside className="space-y-4" aria-label="检测操作面板">
          <Card>
            <h2 className="text-sm font-semibold text-primary">操作步骤</h2>
            <Stepper className="mt-4" steps={['图片', '盲道', '检测']} current={0} />
            <p className="mt-4 text-sm text-secondary">
              先选择图片，再圈出盲道，最后开始检测。功能将在后续轮次逐步接入。
            </p>
            <Button className="mt-4 w-full" size="lg" disabled>
              开始检测
            </Button>
          </Card>

          <Card>
            <Slider
              label="显示置信度阈值"
              value={0.25}
              min={0.05}
              max={0.95}
              step={0.01}
              disabled
              help="滑块只筛选同一次推理的结果，不会重新运行模型；本次没检出的物体，调低阈值也不会出现。"
            />
          </Card>

          <Card>
            <h2 className="text-sm font-semibold text-primary">本次结果</h2>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {OCCUPANCY_STATUSES.map((status) => (
                <div key={status} className="flex items-center justify-between gap-2">
                  <StatusBadge status={status} />
                  <span className="text-sm font-semibold text-secondary">0</span>
                </div>
              ))}
            </div>
            <div className="mt-4 border-t border-line pt-3">
              <p className="text-sm text-muted">检测后，这里会列出每个目标的类别和判断依据。</p>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  )
}

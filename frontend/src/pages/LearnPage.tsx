// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2；修改：R2-fix1 2026-11-21；修改：R3A-fix1 2026-11-21；修改：R3B 2026-11-22
import { Image as ImageIcon } from 'lucide-react'
import { Link } from 'react-router'

import { CaseThumbnail } from '../components/canvas/CaseThumbnail'
import { Card, buttonStyles } from '../components/ui'
import { useCaseStore } from '../store/caseStore'

const sections = [
  { id: 'steps', title: '分步讲解', know: 'YOLO 从输入图片到输出检测框，大致经过哪几步。' },
  { id: 'threshold', title: '置信度阈值', know: '拖动阈值为什么只会筛选已有结果，而不会重新跑模型。' },
  { id: 'polygon', title: '盲道区域判断', know: '同一个检测框，为什么换个盲道范围就可能是不同状态。' },
  { id: 'iou', title: 'IoU 手动量尺', know: '怎样用交集和并集判断两个框重合得好不好。' },
  { id: 'errors', title: '典型错误案例', know: '漏检、误检、遮挡和标注不准分别长什么样。' },
  { id: 'quiz', title: '互动测验', know: '用几道小题检查自己是否真的理解了本节概念。' },
]

export function LearnPage() {
  // 教学模式与检测页共用同一份“当前案例”，只读取已有数据，不在这里出题或判定。
  const imageUrl = useCaseStore((state) => state.imageUrl)
  const imageName = useCaseStore((state) => state.imageName)
  const imageWidth = useCaseStore((state) => state.imageWidth)
  const imageHeight = useCaseStore((state) => state.imageHeight)
  const polygons = useCaseStore((state) => state.polygons)
  const detections = useCaseStore((state) => state.detections)

  return (
    <div>
      <header className="mb-6">
        <p className="text-sm font-medium text-brand-ink">教学模式</p>
        <h1 className="mt-1 text-2xl font-bold text-primary">原理教学</h1>
        <p className="mt-1 text-sm text-secondary">
          围绕当前图片理解 YOLO 的处理步骤、置信度、区域判断和模型局限。
        </p>
      </header>

      <Card className="mb-6" data-testid="learn-case-banner">
        {imageUrl ? (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="w-full shrink-0 sm:w-[280px]">
              <CaseThumbnail />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-brand-ink">当前案例</p>
              <p className="mt-1 break-all text-lg font-semibold text-primary">
                {imageName ?? '未命名图片'}
              </p>
              <p className="mt-1 flex flex-wrap gap-x-4 text-sm text-secondary">
                <span>
                  {imageWidth} × {imageHeight}
                </span>
                <span>盲道 {polygons.length} 个</span>
                <span>检测结果 {detections?.length ?? 0} 个</span>
              </p>
              <p className="mt-2 text-sm leading-relaxed text-secondary">
                缩略图上的黄色区域是盲道，彩色框是本次检测结果。
              </p>
            </div>
            <Link
              to="/detect"
              className={buttonStyles('secondary', 'md', 'shrink-0')}
            >
              更换图片
            </Link>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-semibold text-primary">还没有当前案例</p>
              <p className="mt-1 text-sm text-secondary">
                先到检测页上传图片并完成一次检测，这里会显示缩略图。
              </p>
            </div>
            <Link to="/detect" className={buttonStyles('secondary', 'md')}>
              去检测页
            </Link>
          </div>
        )}
      </Card>

      <div className="grid gap-8 lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="self-start lg:sticky lg:top-24">
          <Card className="p-4">
            <div className="flex items-center gap-3 border-b border-line pb-3">
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt={`当前案例图片：${imageName ?? '未命名图片'}`}
                  className="size-10 shrink-0 rounded-control border border-line object-cover"
                />
              ) : (
                <span className="flex size-10 shrink-0 items-center justify-center rounded-control bg-panel text-secondary">
                  <ImageIcon className="size-5" aria-hidden="true" />
                </span>
              )}
              <div className="min-w-0">
                <p className="text-sm font-medium text-primary">当前图片</p>
                {imageUrl ? (
                  <div className="text-sm text-secondary" data-testid="learn-image-meta">
                    <p className="break-all">{imageName ?? '未命名图片'}</p>
                    <p>
                      {imageWidth} × {imageHeight}
                    </p>
                    <p>盲道 {polygons.length} 个</p>
                  </div>
                ) : (
                  <p className="text-sm text-muted">尚未选择</p>
                )}
              </div>
            </div>
            <Link to="/detect" className={buttonStyles('secondary', 'md', 'mt-3 w-full')}>
              {imageUrl ? '去检测页更换图片' : '去检测页选择图片'}
            </Link>
            <nav aria-label="本页目录" className="mt-4">
              <p className="text-sm font-semibold text-primary">本页目录</p>
              <ol className="mt-2 space-y-1">
                {sections.map((section, index) => (
                  <li key={section.id}>
                    <a
                      href={`#${section.id}`}
                      className="flex items-center gap-2 rounded-control px-2 py-2 text-sm text-secondary transition-colors hover:bg-panel hover:text-primary"
                    >
                      <span className="w-4 text-right text-muted">{index + 1}</span>
                      {section.title}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </Card>
        </aside>

        <div className="space-y-4">
          <Card className="border-brand/30 bg-brand-soft/40">
            <p className="text-sm font-medium text-brand-ink">
              教学提示：本页先搭好结构，具体内容和交互会在后续轮次逐步加入。
            </p>
          </Card>

          {sections.map((section, index) => (
            <section key={section.id} id={section.id} className="scroll-mt-24">
              <Card>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-xl font-bold text-primary">
                    {index + 1}. {section.title}
                  </h2>
                  <span className="text-sm text-muted">第 {index + 1} 节</span>
                </div>
                <p className="mt-2 text-sm text-secondary">
                  <span className="font-medium text-primary">学完这节你会知道：</span>
                  {section.know}
                </p>
                <div className="mt-6 rounded-control border border-dashed border-line bg-panel/50 px-6 py-12 text-center">
                  <p className="text-sm text-muted">本节内容将在后续轮次加入</p>
                </div>
              </Card>
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}
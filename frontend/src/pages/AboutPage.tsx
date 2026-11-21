// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2；修改：R2-fix1 2026-11-21
import {
  CircleCheck,
  DatabaseZap,
  EyeOff,
  Info,
  ShieldAlert,
  TriangleExclamationPoint,
} from 'lucide-react'

import { Card, DemoTag } from '../components/ui'

const categories = [
  ['person', '行人'],
  ['bicycle', '自行车'],
  ['motorcycle', '摩托车 / 电动车'],
  ['car', '汽车'],
  ['bus', '公交车'],
  ['truck', '卡车'],
  ['bench', '长椅'],
  ['chair', '椅子'],
  ['potted plant', '盆栽'],
  ['fire hydrant', '消防栓'],
  ['suitcase', '行李箱'],
  ['dog', '狗'],
]

const unknownObstacles = ['锥桶', '垃圾桶', '施工围挡', '石墩']

const usageSteps = [
  '选择一张盲道照片，或打开预设示例。',
  '在图片上圈出盲道区域，可以画多个多边形。',
  '开始检测，查看检出的目标、置信度和判断依据。',
  '进入先猜后看练习或原理教学，理解 AI 的判断。',
]

export function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header>
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-medium text-brand-ink">关于本站</p>
          <DemoTag text="教学设计" />
        </div>
        <h1 className="mt-1 text-2xl font-bold text-primary">网站说明</h1>
        <p className="mt-2 max-w-3xl text-secondary">
          PathLab
          是一个面向计算机视觉初学者的教学网站：用校园盲道照片演示目标检测，并解释模型能做什么、不能做什么。
        </p>
      </header>

      <Card>
        <h2 className="text-xl font-bold text-primary">YOLO11n 是什么</h2>
        <p className="mt-2 text-secondary">
          YOLO11n 是一种轻量的目标检测模型，输入一张图片，输出图中物体的类别、位置框和置信度。本站使用
          Ultralytics 提供的 YOLO11n 官方预训练权重，在 CPU
          上运行，只保留与盲道占用相关的 12 个类别。模型检测到物体，不等于已经判断它占用了盲道；占用判断还要结合人工标注的盲道区域。
        </p>
      </Card>

      <Card padded={false}>
        <div className="p-6 pb-4">
          <h2 className="text-xl font-bold text-primary">可识别的 12 个类别</h2>
          <p className="mt-1 text-sm text-secondary">
            模型基于 COCO 数据集的 80 类训练，这里只展示与盲道占用相关的类别。
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] border-collapse text-left text-sm">
            <thead>
              <tr className="bg-panel text-secondary">
                <th scope="col" className="px-6 py-3 font-medium">
                  英文类别名
                </th>
                <th scope="col" className="px-6 py-3 font-medium">
                  中文名
                </th>
              </tr>
            </thead>
            <tbody>
              {categories.map(([english, chinese]) => (
                <tr key={english} className="border-t border-line">
                  <td className="px-6 py-2 font-mono text-secondary">{english}</td>
                  <td className="px-6 py-2 text-primary">{chinese}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <h2 className="text-xl font-bold text-primary">模型不认识的常见障碍物</h2>
        <p className="mt-2 text-secondary">
          COCO 数据集不包含这些物体，模型无法可靠地检出它们，需要人工复核：
        </p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {unknownObstacles.map((item) => (
            <li
              key={item}
              className="rounded-pill border border-line bg-panel px-3 py-1 text-sm text-secondary"
            >
              {item}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-muted">
          这也是本站要讲“模型局限”的原因：看不见的物体，不代表盲道上没有。
        </p>
      </Card>

      <Card>
        <h2 className="text-xl font-bold text-primary">使用方法</h2>
        <ol className="mt-3 grid gap-3 sm:grid-cols-2">
          {usageSteps.map((step, index) => (
            <li key={step} className="flex items-start gap-3 rounded-control bg-panel/60 p-4">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-pill bg-brand text-sm font-bold text-primary">
                {index + 1}
              </span>
              <span className="text-sm leading-relaxed text-secondary">{step}</span>
            </li>
          ))}
        </ol>
      </Card>

      <Card>
        <h2 className="text-xl font-bold text-primary">隐私与数据处理</h2>
        <ul className="mt-3 space-y-3 text-sm text-secondary">
          <li className="flex items-start gap-3">
            <DatabaseZap className="mt-1 size-5 shrink-0 text-clear" aria-hidden="true" />
            上传的图片只在服务器内存中处理，不写入磁盘、不保存，也不会出现在日志里。
          </li>
          <li className="flex items-start gap-3">
            <EyeOff className="mt-1 size-5 shrink-0 text-clear" aria-hidden="true" />
            内置示例图片中的人脸和车牌已做模糊处理。
          </li>
          <li className="flex items-start gap-3">
            <CircleCheck className="mt-1 size-5 shrink-0 text-clear" aria-hidden="true" />
            练习和测验成绩只在当前页面显示，不保存、不排名，也不需要账号。
          </li>
        </ul>
      </Card>

      <Card className="border-suspected/30 bg-suspected-soft">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-1 size-6 shrink-0 text-suspected" aria-hidden="true" />
          <div>
            <h2 className="text-lg font-bold text-suspected">免责声明</h2>
            <p className="mt-1 text-body font-semibold text-suspected">
              检测结果仅用于教学与辅助分析，不代表盲道安全可通行。
            </p>
            <p className="mt-2 text-sm text-secondary">
              本网站不是导盲工具，不能替代现场观察和专业判断。模型可能漏检、误检，二维图像也无法完整反映真实路况。
            </p>
          </div>
        </div>
      </Card>

      <Card>
        <div className="flex items-start gap-3">
          <Info className="mt-1 size-5 shrink-0 text-info" aria-hidden="true" />
          <div>
            <h2 className="text-xl font-bold text-primary">开源组件说明</h2>
            <p className="mt-2 text-sm text-secondary">
              本站使用 Ultralytics YOLO（YOLO11n
              官方权重）完成目标检测。Ultralytics YOLO 采用 AGPL-3.0
              许可证；模型权重不随仓库提交，需在准备阶段单独下载。
            </p>
          </div>
        </div>
      </Card>

      <p className="flex items-center gap-2 pb-2 text-sm text-muted">
        <TriangleExclamationPoint className="size-4" aria-hidden="true" />
        页面中的静态插画和流程示意均标注“教学示意”，不代表模型真实输出。
      </p>
    </div>
  )
}

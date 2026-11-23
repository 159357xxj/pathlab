// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-23，R4B；修改：R4B-fix1 2026-11-23；修改：R4B-fix2 2026-11-24
import { describe, expect, it } from 'vitest'

import type { DetectionTargetData, GroundTruth } from '../content/schema'
import {
  AUTHOR_CATEGORIES,
  applyCategory,
  boxFromDrag,
  buildAuthorPreview,
  buildAuthorSample,
  customCategoryInfo,
  detectionLooksAdopted,
  groundTruthFromDetection,
  imageExtensionForFile,
  imageFileNameForId,
  nextSampleId,
  parseAuthorDraft,
  resolveCustomCategory,
  resizeBox,
  type AuthorMeta,
} from './authorSample'
import type { TrackPolygon } from '../store/caseStore'

const polygon: TrackPolygon = {
  id: 'polygon-1',
  points: [
    { x: 10, y: 10 },
    { x: 300, y: 10 },
    { x: 300, y: 300 },
    { x: 10, y: 300 },
  ],
}

function detection(
  overrides: Partial<DetectionTargetData> = {},
): DetectionTargetData {
  return {
    id: 'd1',
    class_name: 'bicycle',
    label_zh: '自行车',
    confidence: 0.8,
    box: [20, 20, 120, 120],
    ground_point: [70, 120],
    overlap_ratio: 0.8,
    status: 'suspected',
    reason: '底边中心点位于盲道区域内',
    ...overrides,
  }
}

function groundTruth(overrides: Partial<GroundTruth> = {}): GroundTruth {
  return {
    id: 'g1',
    class_name: 'bicycle',
    label_zh: '自行车',
    box: [20, 20, 120, 120],
    occupies: 'yes',
    note: '车轮压在盲道上。',
    ...overrides,
  }
}

function meta(overrides: Partial<AuthorMeta> = {}): AuthorMeta {
  return {
    id: 'sample-03',
    title: '盲道上的自行车',
    description: 'AI 正确检出自行车，锥桶需要人工补框。',
    featured: true,
    errorCase: null,
    errorExplanation: '',
    placeholder: false,
    ...overrides,
  }
}

describe('authorSample', () => {
  it('按已有示例计算下一个编号', () => {
    expect(nextSampleId(['sample-01', 'sample-02'])).toBe('sample-03')
    expect(nextSampleId(['sample-01', 'sample-03'])).toBe('sample-02')
    expect(nextSampleId([])).toBe('sample-01')
  })

  it('图片扩展名和导出图片名按实际文件决定', () => {
    expect(imageExtensionForFile(null)).toBe('jpg')
    expect(
      imageExtensionForFile({ name: 'p.png', type: 'image/png' }),
    ).toBe('png')
    expect(
      imageExtensionForFile({ name: 'p.jpg', type: 'image/jpeg' }),
    ).toBe('jpg')
    expect(imageFileNameForId('sample-07', 'png')).toBe('sample-07.png')
  })

  it('切换预设类别会同步中英文，其他类别保留自定义名称', () => {
    const cone = applyCategory(groundTruth(), 'traffic_cone')
    expect(cone.class_name).toBe('traffic_cone')
    expect(cone.label_zh).toBe('锥桶')

    const other = applyCategory(
      { ...groundTruth(), class_name: 'other', label_zh: '施工牌' },
      'other',
    )
    expect(other.class_name).toBe('other')
    expect(other.label_zh).toBe('施工牌')

    const freshOther = applyCategory(groundTruth(), 'other')
    expect(freshOther.label_zh).toBe('其他障碍物')
  })

  it('保留 17 个基本类别选项，并解析已知 COCO 名称', () => {
    expect(AUTHOR_CATEGORIES).toHaveLength(17)
    expect(resolveCustomCategory('猫')).toEqual({
      class_name: 'cat',
      label_zh: '猫',
    })
    expect(resolveCustomCategory('手提包')).toEqual({
      class_name: 'handbag',
      label_zh: '手提包',
    })
    expect(resolveCustomCategory('cat')).toEqual({
      class_name: 'cat',
      label_zh: '猫',
    })
    expect(resolveCustomCategory('traffic light')).toEqual({
      class_name: 'traffic light',
      label_zh: '红绿灯',
    })
    expect(resolveCustomCategory('  traffic light  ')).toEqual({
      class_name: 'traffic light',
      label_zh: '红绿灯',
    })
    expect(resolveCustomCategory('锥桶')).toEqual({
      class_name: 'traffic_cone',
      label_zh: '锥桶',
    })
    expect(resolveCustomCategory('施工牌')).toEqual({
      class_name: 'other',
      label_zh: '施工牌',
    })
    expect(resolveCustomCategory('猫咪')).toEqual({
      class_name: 'other',
      label_zh: '猫咪',
    })
  })

  it('区分类别是 COCO 未展示、COCO 不认识还是待确认', () => {
    expect(customCategoryInfo(groundTruth()).kind).toBe('display')
    expect(
      customCategoryInfo(
        groundTruth({ class_name: 'cat', label_zh: '猫' }),
      ).kind,
    ).toBe('coco-undisplayed')
    expect(
      customCategoryInfo(
        groundTruth({ class_name: 'handbag', label_zh: '手提包' }),
      ).kind,
    ).toBe('coco-undisplayed')
    expect(
      customCategoryInfo(
        groundTruth({ class_name: 'traffic_cone', label_zh: '锥桶' }),
      ).kind,
    ).toBe('custom-unknown')
    expect(
      customCategoryInfo(
        groundTruth({ class_name: 'other', label_zh: '施工牌' }),
      ).kind,
    ).toBe('unconfirmed')
    expect(
      customCategoryInfo(
        groundTruth({
          class_name: 'custom_unknown',
          label_zh: '猫咪',
        }),
      ).kind,
    ).toBe('custom-unknown')
  })

  it('猫和手提包按 COCO 未展示解释，锥桶按 COCO 不认识解释', () => {
    const catPreview = buildAuthorPreview(
      [polygon],
      [],
      [groundTruth({ class_name: 'cat', label_zh: '猫' })],
    )
    expect(catPreview.summary.unknownClass).toBe(0)
    expect(catPreview.comparison.groundTruth[0].siteFiltered).toBe(true)
    expect(
      catPreview.summary.knowledgePoints.some(
        (item) => item.id === 'unknown-class',
      ),
    ).toBe(false)

    const handbagPreview = buildAuthorPreview(
      [polygon],
      [],
      [groundTruth({ class_name: 'handbag', label_zh: '手提包' })],
    )
    expect(handbagPreview.summary.unknownClass).toBe(0)
    expect(handbagPreview.comparison.groundTruth[0].siteFiltered).toBe(true)

    const conePreview = buildAuthorPreview(
      [polygon],
      [],
      [groundTruth({ class_name: 'traffic_cone', label_zh: '锥桶' })],
    )
    expect(conePreview.summary.unknownClass).toBe(1)
    expect(conePreview.summary.knowledgePoints.map((item) => item.id)).toContain(
      'unknown-class',
    )

    const unconfirmedPreview = buildAuthorPreview(
      [polygon],
      [],
      [groundTruth({ class_name: 'other', label_zh: '施工牌' })],
    )
    expect(unconfirmedPreview.summary.unknownClass).toBe(0)
    expect(
      unconfirmedPreview.summary.knowledgePoints.some(
        (item) => item.id === 'unknown-class',
      ),
    ).toBe(false)
  })

  it('采纳 AI 框时沿用类别和位置，并把 AI 状态转成占用答案', () => {
    const adopted = groundTruthFromDetection(
      detection({ id: 'd2', status: 'review' }),
      [groundTruth()],
    )
    expect(adopted.id).toBe('g2')
    expect(adopted.class_name).toBe('bicycle')
    expect(adopted.box).toEqual([20, 20, 120, 120])
    expect(adopted.occupies).toBe('unsure')
    expect(adopted.note).toContain('采纳 AI 框')
  })

  it('拖动四角或四边会更新对应边界并限制最小尺寸', () => {
    const box = [20, 20, 120, 120] as const
    expect(resizeBox(box, 'nw', { x: 5, y: 8 }, 300, 300)).toEqual([
      5, 8, 120, 120,
    ])
    expect(resizeBox(box, 'e', { x: 200, y: 400 }, 300, 300)).toEqual([
      20, 20, 200, 120,
    ])
    expect(resizeBox(box, 'sw', { x: -20, y: 200 }, 300, 300)).toEqual([
      0, 20, 120, 200,
    ])
    expect(resizeBox(box, 'w', { x: 119, y: 50 }, 300, 300)).toEqual([
      112, 20, 120, 120,
    ])
  })

  it('按住拖拽可生成标准框，太小或反向拖动不会生成', () => {
    expect(
      boxFromDrag({ x: 200, y: 180 }, { x: 40, y: 30 }, 300, 300),
    ).toEqual([40, 30, 200, 180])
    expect(
      boxFromDrag({ x: 10, y: 10 }, { x: 15, y: 15 }, 300, 300),
    ).toBeNull()
    expect(
      boxFromDrag({ x: -10, y: -10 }, { x: 5, y: 5 }, 300, 300),
    ).toBeNull()
  })

  it('完整数据可以导出，并生成与 index.json 对齐的条目', () => {
    const result = buildAuthorSample({
      meta: meta(),
      extension: 'jpg',
      width: 320,
      height: 320,
      polygons: [polygon],
      detections: [detection()],
      groundTruth: [groundTruth()],
    })
    expect(result.ok).toBe(true)
    if (!result.ok) {
      return
    }
    expect(result.sample.id).toBe('sample-03')
    expect(result.sample.image).toBe('sample-03.jpg')
    expect(result.sample.groundTruth[0].box).toEqual([20, 20, 120, 120])
    expect(result.indexEntry).toEqual({
      id: 'sample-03',
      title: '盲道上的自行车',
      description: 'AI 正确检出自行车，锥桶需要人工补框。',
      tags: ['首页精选'],
      featured: true,
      errorCase: null,
      placeholder: false,
      thumbnail: 'sample-03.jpg',
    })
    expect(JSON.parse(result.json).id).toBe('sample-03')
  })

  it('导出前会指出缺失的盲道、AI 结果、标准框和错误说明', () => {
    const result = buildAuthorSample({
      meta: meta({ errorCase: 'missed' }),
      extension: 'jpg',
      width: 320,
      height: 320,
      polygons: [],
      detections: null,
      groundTruth: [],
    })
    expect(result.ok).toBe(false)
    if (result.ok) {
      return
    }
    expect(result.errors.join('；')).toContain('至少画一个盲道区域')
    expect(result.errors.join('；')).toContain('请先点“运行检测”')
    expect(result.errors.join('；')).toContain('至少制作一个标准框')
    expect(result.errors.join('；')).toContain('错误说明')
  })

  it('“其他”类别必须填写具体名称，框不能超出图片', () => {
    const other = buildAuthorSample({
      meta: meta(),
      extension: 'jpg',
      width: 320,
      height: 320,
      polygons: [polygon],
      detections: [detection()],
      groundTruth: [
        groundTruth({
          id: 'g1',
          class_name: 'other',
          label_zh: '其他障碍物',
        }),
      ],
    })
    expect(other.ok).toBe(false)
    if (!other.ok) {
      expect(other.errors.join('；')).toContain('类别还未确认')
    }

    const unconfirmedNamed = buildAuthorSample({
      meta: meta(),
      extension: 'jpg',
      width: 320,
      height: 320,
      polygons: [polygon],
      detections: [detection()],
      groundTruth: [
        groundTruth({
          id: 'g1',
          class_name: 'other',
          label_zh: '猫咪',
        }),
      ],
    })
    expect(unconfirmedNamed.ok).toBe(false)
    if (!unconfirmedNamed.ok) {
      expect(unconfirmedNamed.errors.join('；')).toContain('类别还未确认')
    }

    const outside = buildAuthorSample({
      meta: meta(),
      extension: 'jpg',
      width: 320,
      height: 320,
      polygons: [polygon],
      detections: [detection()],
      groundTruth: [
        groundTruth({
          id: 'g1',
          class_name: 'other',
          label_zh: '施工牌',
          box: [20, 20, 400, 120],
        }),
      ],
    })
    expect(outside.ok).toBe(false)
    if (!outside.ok) {
      expect(outside.errors.join('；')).toContain('超出照片范围')
    }
  })

  it('人工确认过的非 COCO 类别可以导出，并保留中性数据语义', () => {
    const result = buildAuthorSample({
      meta: meta(),
      extension: 'jpg',
      width: 320,
      height: 320,
      polygons: [polygon],
      detections: [detection()],
      groundTruth: [
        groundTruth({
          id: 'g1',
          class_name: 'custom_unknown',
          label_zh: '猫咪',
        }),
      ],
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.sample.groundTruth[0].class_name).toBe('custom_unknown')
      expect(customCategoryInfo(result.sample.groundTruth[0]).kind).toBe(
        'custom-unknown',
      )
    }
  })

  it('重复采纳同一个 AI 框会被识别', () => {
    expect(detectionLooksAdopted(detection(), [groundTruth()])).toBe(true)
    expect(
      detectionLooksAdopted(detection(), [
        groundTruth({ box: [20, 20, 80, 100] }),
      ]),
    ).toBe(false)
  })

  it('预览会标出误检、漏检和模型不认识的物体', () => {
    const preview = buildAuthorPreview(
      [polygon],
      [
        detection({ id: 'd1' }),
        detection({
          id: 'd2',
          class_name: 'dog',
          label_zh: '狗',
          box: [200, 200, 280, 280],
          confidence: 0.06,
          status: 'clear',
        }),
      ],
      [
        groundTruth(),
        groundTruth({
          id: 'g2',
          class_name: 'traffic_cone',
          label_zh: '锥桶',
          box: [500, 500, 560, 600],
          occupies: 'yes',
        }),
      ],
    )

    expect(preview.summary.aiCount).toBe(2)
    expect(preview.summary.falsePositive).toBe(1)
    expect(preview.summary.missed).toBe(1)
    expect(preview.summary.unknownClass).toBe(1)
    expect(preview.summary.knowledgePoints.map((item) => item.id)).toContain(
      'unknown-class',
    )
  })

  it('预览会标出位置偏了', () => {
    const preview = buildAuthorPreview(
      [polygon],
      [detection({ box: [40, 40, 140, 140] })],
      [groundTruth()],
    )
    expect(preview.comparison.detections[0].judgement).toBe('offset')
    expect(preview.summary.offset).toBe(1)
  })

  it('预览会标出占用判断不一致', () => {
    const farPolygon: TrackPolygon = {
      id: 'polygon-far',
      points: [
        { x: 500, y: 500 },
        { x: 600, y: 500 },
        { x: 600, y: 600 },
        { x: 500, y: 600 },
      ],
    }
    const preview = buildAuthorPreview(
      [farPolygon],
      [detection()],
      [groundTruth()],
    )
    expect(preview.comparison.detections[0].judgement).toBe('right')
    expect(preview.summary.occupancyMismatch).toBe(1)
  })

  it('草稿可以只有 AI 结果，尺寸不符时会拒绝导入', () => {
    const accepted = parseAuthorDraft(
      {
        title: '待完成',
        image: { width: 320, height: 320 },
        polygons: [
          [
            [10, 10],
            [300, 10],
            [300, 300],
          ],
        ],
        detections: [detection()],
      },
      { width: 320, height: 320 },
    )
    expect(accepted.ok).toBe(true)
    if (accepted.ok) {
      expect(accepted.draft.polygons).toHaveLength(1)
      expect(accepted.draft.detections[0].id).toBe('d1')
    }

    const rejected = parseAuthorDraft(
      { detections: [detection()], width: 640, height: 480 },
      { width: 320, height: 320 },
    )
    expect(rejected.ok).toBe(false)
    if (!rejected.ok) {
      expect(rejected.errors[0]).toContain('请选同名照片')
    }
  })

  it('预览会使用最终盲道重新判断占用', () => {
    const noPolygonPreview = buildAuthorPreview([], [detection()], [])
    expect(noPolygonPreview.liveDetections[0].status).toBe('undetermined')

    const withPolygonPreview = buildAuthorPreview(
      [polygon],
      [detection()],
      [],
    )
    expect(withPolygonPreview.liveDetections[0].status).toBe('suspected')
  })
})

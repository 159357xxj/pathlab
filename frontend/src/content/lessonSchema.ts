// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-26，R6A；修改：R6A-fix1 2026-11-26；修改：R6B 2026-11-26
/**
 * 教学页文案的内容契约。讲解正文放在 lessons.json，组件只负责交互与排版；
 * 所有教学草稿必须标 draft: true，避免把未审核文案当成定稿发布。
 */
import { z } from 'zod'

/**
 * 错误类型键。与 schema.ts 的 ERROR_CASE_VALUES 保持一致（lessons.test.ts 会核对），
 * 这里单独写一份是为了让本文件不依赖其它模块：check:content 走 node 直接运行，
 * 无扩展名的相对导入在 Node ESM 下找不到文件。
 */
const ERROR_CASE_KEYS = [
  'missed',
  'false_positive',
  'occlusion',
  'bad_polygon',
  'unknown_class',
] as const

const text = z.string().min(1, '不能为空')
const lessonSectionSchema = z.object({
  title: text,
  know: text,
})
const fullLessonSectionSchema = lessonSectionSchema.extend({
  summary: text,
})

const stepSchema = z.object({
  title: text,
  lead: text,
  body: text,
  hint: text,
})

const conceptSchema = z.object({
  term: text,
  english: text,
  text: text,
})

const tryTipSchema = z.object({
  label: text,
  text: text,
})

const ruleStepSchema = z.object({
  title: text,
  body: text,
})

const estimateFeedbackSchema = z.object({
  maxError: z.number().min(0, '不能小于 0').max(1, '不能大于 1'),
  text: text,
})

const errorTypeSchema = z.object({
  type: z.enum(ERROR_CASE_KEYS, '只能是五种错误类型之一'),
  label: text,
  oneLiner: text,
})

export const lessonContentSchema = z.object({
  draft: z.literal(true, '教学内容必须标为 draft: true'),
  sourceLabels: z.object({
    placeholderTag: text,
    uploadedTag: text,
    storedTag: text,
  }),
  page: z.object({
    eyebrow: text,
    title: text,
    intro: text,
    currentCase: text,
    thumbnailPlaceholderNote: text,
    thumbnailUploadedNote: text,
    thumbnailStoredNote: text,
    autoSampleNotice: text,
    sampleSourceNote: text,
    uploadedSourceNote: text,
    noCase: text,
    noCaseHint: text,
    changeImage: text,
    chooseSample: text,
    uploadAtDetect: text,
    loadingSample: text,
    sampleLoadFailed: text,
    imageMeta: text,
    polygonMeta: text,
    detectionMeta: text,
    draftBadge: text,
  }),
  sections: z.object({
    steps: fullLessonSectionSchema.extend({
      intro: text,
      stepTitles: z.array(text).length(5, '分步讲解必须有 5 个步骤'),
      steps: z.array(stepSchema).length(5, '分步讲解必须有 5 个步骤的正文'),
      scalingCaption: text,
      scalingNote: text,
      scalingOriginal: text,
      scalingModel: text,
      scalingPadding: text,
      scalingKeepRatio: text,
      scalingSchematicBadge: text,
      scalingActualTitle: text,
      scalingExamples: z.array(text).length(3, '需要三个已核对的输入尺寸例子'),
      scalingActualNote: text,
      edgeDemoTitle: text,
      edgeFooter: text,
      edgeDisclaimer: text,
      edgeNote: text,
      realOutputNote: text,
      realOutputNoLowNote: text,
      placeholderOutputNote: text,
      placeholderFilterNote: text,
      candidateCount: text,
      clickBoxHint: text,
      lowConfidenceCandidate: text,
      noDetections: text,
      boxInfoTitle: text,
      boxInfoBox: text,
      boxInfoClass: text,
      boxInfoConfidence: text,
      boxInfoClose: text,
      concepts: z.array(conceptSchema).length(3, '检测框、类别、置信度三张概念卡'),
      filterIntro: text,
      nmsTitle: text,
      nmsText: text,
      thresholdLayerTitle: text,
      thresholdLayerText: text,
      iouLink: text,
      thresholdSliderLabel: text,
      step4Kept: text,
      step4Hidden: text,
      resultReal: text,
      resultStored: text,
      resultPlaceholder: text,
      resultRule: text,
      resultEmpty: text,
    }),
    threshold: fullLessonSectionSchema.extend({
      intro: text,
      fixedNote: text,
      kept: text,
      hidden: text,
      unit: text,
      barsTitle: text,
      barsReal: text,
      barsStored: text,
      barsPlaceholder: text,
      barsCaption: text,
      placeholderNote: text,
      thresholdMark: text,
      tryTitle: text,
      tryTips: z.array(tryTipSchema).length(2, '需要两个试一试提示'),
      noChangeNote: text,
      empty: text,
    }),
    polygon: fullLessonSectionSchema.extend({
      intro: text,
      localOnlyNote: text,
      placeholderNote: text,
      dragHint: text,
      stageReal: text,
      stageStored: text,
      stagePlaceholder: text,
      stageRule: text,
      restore: text,
      targetsTitle: text,
      targetsCaption: text,
      targetsEmpty: text,
      targetName: text,
      confidenceShort: text,
      groundPoint: text,
      groundInside: text,
      groundOutside: text,
      overlap: text,
      reason: text,
      ruleTitle: text,
      ruleSteps: z.array(ruleStepSchema).length(3, '占用规则必须有三步'),
      perspectiveTitle: text,
      perspectiveBody: text,
      diagramCaption: text,
      diagramLabels: z.object({
        blindPath: text,
        box: text,
        ground: text,
        truePoint: text,
        groundOutside: text,
        trueInside: text,
        floating: text,
        perspective: text,
      }),
    }),
    iou: fullLessonSectionSchema.extend({
      intro: text,
      boardTitle: text,
      boardCaption: text,
      schematicTag: text,
      dragHint: text,
      keyboardHint: text,
      reset: text,
      boxALabel: text,
      boxBLabel: text,
      intersectionLabel: text,
      unionLabel: text,
      intersectionArea: text,
      unionArea: text,
      iouLabel: text,
      formula: text,
      areaNote: text,
      barTitle: text,
      barMidLabel: text,
      challenge1Title: text,
      challenge1Hint: text,
      challenge1Pending: text,
      challenge1Done: text,
      challenge2Title: text,
      challenge2Intro: text,
      estimateTag: text,
      estimateLabel: text,
      estimateHint: text,
      reveal: text,
      revealedLabel: text,
      nextGroup: text,
      restartGroups: text,
      actualLabel: text,
      estimateErrorLabel: text,
      progress: text,
      estimateFeedback: z.array(estimateFeedbackSchema).length(3, '估计反馈需要三档'),
      purposesTitle: text,
      purposes: z.array(ruleStepSchema).length(2, 'IoU 必须说明两个用途'),
    }),
    errors: fullLessonSectionSchema.extend({
      intro: text,
      casesTitle: text,
      casesCaption: text,
      placeholderNotice: text,
      placeholderDetail: text,
      emptyState: text,
      loadFailed: text,
      retry: text,
      typeLabel: text,
      reasonLabel: text,
      cardLabel: text,
      openInDetect: text,
      legend: text,
      thumbnailNote: text,
      noCase: text,
      caseCount: text,
      typesTitle: text,
      typeEmptyHint: text,
      errorTypes: z.array(errorTypeSchema).length(5, '五种错误类型都要有文字说明'),
    }),
    quiz: lessonSectionSchema,
  }),
})

export type LessonContent = z.infer<typeof lessonContentSchema>
export type WalkthroughStep = z.infer<typeof stepSchema>
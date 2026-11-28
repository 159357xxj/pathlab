// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-24，R5A；修改：R5A-fix1 2026-11-24；修改：R5A-fix2 2026-11-24；修改：R7-fix1 2026-11-28
import { describe, expect, it } from 'vitest'

import {
  CORRECTION_CARD_IDS,
  KNOWLEDGE_CARD_ANCHORS,
  REQUIRED_KNOWLEDGE_CARD_IDS,
  knowledgeCardSchema,
  knowledgeCardsSchema,
  type KnowledgeCardData,
} from './knowledgeCardSchema'
import rawCards from './cards.json'
import { ISSUE_CARD_IDS } from './sampleIssueCardIds'

const cards: KnowledgeCardData[] = knowledgeCardsSchema.parse(rawCards)

describe('知识点卡片内容', () => {
  it('正好 10 张，字段齐全、草稿标记和锚点合法', () => {
    expect(cards).toHaveLength(10)
    expect(new Set(cards.map((card) => card.id)).size).toBe(10)
    for (const card of cards) {
      // draft 只是审核状态：草稿和定稿都要能通过其余完整性检查。
      expect(typeof card.draft).toBe('boolean')
      expect(['error', 'concept']).toContain(card.kind)
      expect(card.title.length).toBeGreaterThan(0)
      expect(Array.from(card.oneLiner).length).toBeLessThanOrEqual(30)
      expect(Array.from(card.detail).length).toBeLessThanOrEqual(120)
      expect(KNOWLEDGE_CARD_ANCHORS).toContain(card.learnAnchor)
    }
  })

  it('包含需求规定的全部卡片 id', () => {
    expect(cards.map((card) => card.id)).toEqual(
      expect.arrayContaining([...REQUIRED_KNOWLEDGE_CARD_IDS]),
    )
  })

  it('模型不认识的物体写清 COCO 80 类、网站 12 类和锥桶/垃圾桶', () => {
    const card = cards.find((item) => item.id === 'unknown-class')
    expect(card?.title).toBe('模型不认识的物体')
    expect(card?.detail).toContain('YOLO11n')
    expect(card?.detail).toContain('COCO')
    expect(card?.detail).toContain('80 类')
    expect(card?.detail).toContain('12 类')
    expect(card?.detail).toContain('锥桶')
    expect(card?.detail).toContain('垃圾桶')
  })

  it('接地点卡片写清底边中心近似以及透视、遮挡、悬空的影响', () => {
    const card = cards.find((item) => item.id === 'ground-point')
    expect(card?.detail).toContain('底边')
    expect(card?.detail).toContain('中点')
    expect(card?.detail).toContain('透视')
    expect(card?.detail).toContain('遮挡')
    expect(card?.detail).toContain('悬空')
  })

  it('比对和“我觉得 AI 错了”引用的卡片 id 都存在', () => {
    const ids = new Set(cards.map((card) => card.id))
    for (const referenced of [
      ...Object.values(ISSUE_CARD_IDS).flat(),
      ...Object.values(CORRECTION_CARD_IDS).flat(),
    ]) {
      expect(ids).toContain(referenced)
    }
  })

  it('一句话结论和原理说明都不能是空白，但仍保留字数上限', () => {
    const base = cards[0]
    expect(knowledgeCardSchema.safeParse(base).success).toBe(true)

    for (const value of ['', '   ', '\n\t']) {
      const oneLiner = knowledgeCardSchema.safeParse({ ...base, oneLiner: value })
      expect(oneLiner.success).toBe(false)
      if (!oneLiner.success) {
        expect(oneLiner.error.issues.some((issue) => issue.path.includes('oneLiner'))).toBe(
          true,
        )
      }

      const detail = knowledgeCardSchema.safeParse({ ...base, detail: value })
      expect(detail.success).toBe(false)
      if (!detail.success) {
        expect(detail.error.issues.some((issue) => issue.path.includes('detail'))).toBe(
          true,
        )
      }
    }

    expect(
      knowledgeCardSchema.safeParse({ ...base, oneLiner: '字'.repeat(30) }).success,
    ).toBe(true)
    expect(
      knowledgeCardSchema.safeParse({ ...base, oneLiner: '字'.repeat(31) }).success,
    ).toBe(false)
    expect(
      knowledgeCardSchema.safeParse({ ...base, detail: '字'.repeat(120) }).success,
    ).toBe(true)
    expect(
      knowledgeCardSchema.safeParse({ ...base, detail: '字'.repeat(121) }).success,
    ).toBe(false)
  })

  it('草稿和定稿都能通过校验，完整性要求不因 draft 放宽', () => {
    const card = cards[0]
    expect(knowledgeCardSchema.safeParse({ ...card, draft: true }).success).toBe(true)
    expect(knowledgeCardSchema.safeParse({ ...card, draft: false }).success).toBe(true)
    // draft 改成 false 也不能让空标题、超长正文通过。
    expect(knowledgeCardSchema.safeParse({ ...card, draft: false, title: '' }).success).toBe(
      false,
    )
    expect(
      knowledgeCardSchema.safeParse({ ...card, draft: false, detail: '字'.repeat(121) })
        .success,
    ).toBe(false)
    expect(
      knowledgeCardSchema.safeParse({ ...card, draft: false, learnAnchor: '#unknown' }).success,
    ).toBe(false)
  })
})
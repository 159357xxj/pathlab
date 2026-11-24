// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-24，R5A
/** 读取并校验知识点卡片；页面里不要写死卡片正文。 */
import rawCards from './cards.json'
import {
  knowledgeCardsSchema,
  type KnowledgeCardData,
} from './knowledgeCardSchema'

export const knowledgeCards = knowledgeCardsSchema.parse(rawCards)

const cardsById = new Map<string, KnowledgeCardData>(
  knowledgeCards.map((card) => [card.id, card]),
)

export function getKnowledgeCard(id: string): KnowledgeCardData | undefined {
  return cardsById.get(id)
}

/** 按 id 取卡片；未知 id 直接跳过，避免内容写错时整页白屏。 */
export function getKnowledgeCards(ids: readonly string[]): KnowledgeCardData[] {
  return ids.flatMap((id) => {
    const card = cardsById.get(id)
    return card ? [card] : []
  })
}
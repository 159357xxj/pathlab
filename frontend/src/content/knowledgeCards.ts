// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-24，R5A；修改：R5A-fix1 2026-11-24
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

/**
 * 按 id 取卡片；未知 id 不白屏，但会输出错误日志。
 * 发布前由 check:content 逐个校验示例 cardOverrides，未知 id 必须阻止通过。
 */
export function getKnowledgeCards(ids: readonly string[]): KnowledgeCardData[] {
  return ids.flatMap((id) => {
    const card = cardsById.get(id)
    if (!card) {
      console.error(
        `[PathLab] cards.json 中没有知识点卡片“${id}”，请检查示例的 cardOverrides。`,
      )
      return []
    }
    return [card]
  })
}
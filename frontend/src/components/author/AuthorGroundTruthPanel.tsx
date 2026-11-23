// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-23，R4B；修改：R4B-fix1 2026-11-23；修改：R4B-fix2 2026-11-24
import {
  BoxSelect,
  CircleHelp,
  Info,
  Trash2,
  TriangleAlert,
} from 'lucide-react'

import type { GroundTruth, Occupies } from '../../content/schema'
import {
  applyCategory,
  categorySelectValue,
  CUSTOM_UNKNOWN_CLASS_NAME,
  customCategoryInfo,
  MODEL_CATEGORIES,
  OCCUPANCY_OPTIONS,
  resolveCustomCategory,
  UNKNOWN_CATEGORIES,
} from '../../lib/authorSample'
import { cn } from '../../lib/cn'

interface AuthorGroundTruthPanelProps {
  groundTruth: readonly GroundTruth[]
  selectedId: string | null
  onSelect: (id: string | null) => void
  onChange: (id: string, next: GroundTruth) => void
  onDelete: (id: string) => void
}

/**
 * 标准答案编辑器：每个标准框可单独修改类别、占用和备注。
 * 画布上的拖动也在同一份 groundTruth 状态里更新，因此右侧预览会立即变化。
 */
export function AuthorGroundTruthPanel({
  groundTruth,
  selectedId,
  onSelect,
  onChange,
  onDelete,
}: AuthorGroundTruthPanelProps) {
  if (groundTruth.length === 0) {
    return (
      <div className="rounded-control border border-dashed border-line bg-panel/50 px-4 py-6 text-center">
        <BoxSelect className="mx-auto size-7 text-muted" aria-hidden="true" />
        <p className="mt-2 text-sm font-medium text-primary">还没有标准框</p>
        <p className="mt-1 text-sm leading-relaxed text-secondary">
          点左侧 AI 结果里的“采纳 AI 框”，或在画布空白处按住拖动，手动画出锥桶、垃圾桶等目标。
        </p>
      </div>
    )
  }

  return (
    <ul className="space-y-3" data-testid="author-gt-list">
      {groundTruth.map((item, index) => {
        const selected = item.id === selectedId
        const selectValue = categorySelectValue(item)
        const isOther = selectValue === 'other'
        const categoryInfo = customCategoryInfo(item)
        const CategoryIcon =
          categoryInfo.kind === 'coco-undisplayed'
            ? Info
            : categoryInfo.kind === 'custom-unknown'
              ? TriangleAlert
              : CircleHelp
        return (
          <li
            key={item.id}
            data-testid={`author-gt-item-${item.id}`}
            className={cn(
              'overflow-hidden rounded-control border bg-surface',
              selected ? 'border-brand shadow-card' : 'border-line',
            )}
          >
            <div className="flex items-center gap-2 px-3 py-2">
              <button
                type="button"
                onClick={() => onSelect(selected ? null : item.id)}
                aria-expanded={selected}
                data-testid={`author-gt-select-${item.id}`}
                className="min-w-0 flex-1 text-left"
              >
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-primary">
                    标准框 {index + 1} · {item.label_zh}
                  </span>
                  {categoryInfo.badge ? (
                    <span
                      data-testid={`author-gt-category-status-${item.id}`}
                      data-category-kind={categoryInfo.kind}
                      className={cn(
                        'inline-flex items-center gap-1 rounded-pill px-2 py-0.5 text-sm',
                        categoryInfo.kind === 'coco-undisplayed'
                          ? 'bg-info-soft text-info-ink'
                          : categoryInfo.kind === 'custom-unknown'
                            ? 'bg-review-soft text-review-ink'
                            : 'bg-panel text-secondary',
                      )}
                    >
                      <CategoryIcon className="size-3.5" aria-hidden="true" />
                      {categoryInfo.badge}
                    </span>
                  ) : null}
                </span>
                <span className="mt-1 block text-sm text-muted">
                  {OCCUPANCY_OPTIONS.find((option) => option.value === item.occupies)
                    ?.label ?? item.occupies}
                  {item.note ? ` · ${item.note}` : ''}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onDelete(item.id)}
                aria-label={`删除标准框 ${index + 1}`}
                data-testid={`author-gt-delete-${item.id}`}
                className="rounded-control p-2 text-muted transition-colors hover:bg-suspected-soft hover:text-suspected-ink"
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </button>
            </div>

            {selected ? (
              <div className="space-y-3 border-t border-line bg-panel/35 px-3 py-3">
                <div>
                  <label
                    htmlFor={`author-gt-category-${item.id}`}
                    className="mb-1 block text-sm font-medium text-primary"
                  >
                    类别
                  </label>
                  <select
                    id={`author-gt-category-${item.id}`}
                    data-testid={`author-gt-category-${item.id}`}
                    value={selectValue}
                    onChange={(event) =>
                      onChange(item.id, applyCategory(item, event.target.value))
                    }
                    className="h-10 w-full rounded-control border border-line bg-surface px-3 text-sm text-primary"
                  >
                    <optgroup label="网站展示的 12 类（模型认识）">
                      {MODEL_CATEGORIES.map((category) => (
                        <option key={category.value} value={category.value}>
                          {category.label}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="常见但 COCO 不认识">
                      {UNKNOWN_CATEGORIES.filter(
                        (category) => category.value !== 'other',
                      ).map((category) => (
                        <option key={category.value} value={category.value}>
                          {category.label}
                        </option>
                      ))}
                    </optgroup>
                    <option value="other">其他（填写名称）</option>
                  </select>
                </div>

                {isOther ? (
                  <div>
                    <label
                      htmlFor={`author-gt-other-${item.id}`}
                      className="mb-1 block text-sm font-medium text-primary"
                    >
                      其他类别名称
                      <span className="ml-1 font-normal text-muted">
                        （输入后按 Enter 或点空白处核对）
                      </span>
                    </label>
                    <input
                      id={`author-gt-other-${item.id}`}
                      data-testid={`author-gt-other-${item.id}`}
                      value={item.label_zh}
                      maxLength={30}
                      onChange={(event) =>
                        onChange(item.id, {
                          ...item,
                          class_name: 'other',
                          label_zh: event.target.value,
                        })
                      }
                      onBlur={() => {
                        if (item.class_name !== 'other') {
                          return
                        }
                        const resolved = resolveCustomCategory(item.label_zh)
                        onChange(item.id, {
                          ...item,
                          class_name: resolved.class_name,
                          label_zh: resolved.label_zh,
                        })
                      }}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault()
                          event.currentTarget.blur()
                        }
                      }}
                      placeholder="例如：猫、手提包、traffic light、施工牌"
                      className="h-10 w-full rounded-control border border-line bg-surface px-3 text-sm text-primary"
                    />
                    {isOther &&
                    (categoryInfo.kind === 'unconfirmed' ||
                      item.class_name === CUSTOM_UNKNOWN_CLASS_NAME) ? (
                      <label className="mt-2 flex items-start gap-2 text-sm leading-relaxed text-secondary">
                        <input
                          type="checkbox"
                          data-testid={`author-gt-confirm-unknown-${item.id}`}
                          checked={item.class_name === CUSTOM_UNKNOWN_CLASS_NAME}
                          onChange={(event) =>
                            onChange(item.id, {
                              ...item,
                              class_name: event.target.checked
                                ? CUSTOM_UNKNOWN_CLASS_NAME
                                : 'other',
                            })
                          }
                          className="mt-1 size-4 shrink-0 accent-brand"
                        />
                        <span>
                          我已核对：该类别不在 COCO 80 类中，发布时按“模型不认识”处理。
                        </span>
                      </label>
                    ) : null}
                    {categoryInfo.description ? (
                      <p className="mt-1 text-sm leading-relaxed text-secondary">
                        {categoryInfo.description}
                      </p>
                    ) : null}
                  </div>
                ) : null}

                <fieldset>
                  <legend className="mb-1 text-sm font-medium text-primary">
                    占用情况
                  </legend>
                  <div className="grid grid-cols-3 gap-2">
                    {OCCUPANCY_OPTIONS.map((option) => {
                      const active = item.occupies === option.value
                      return (
                        <button
                          key={option.value}
                          type="button"
                          aria-pressed={active}
                          data-testid={`author-gt-occupies-${item.id}-${option.value}`}
                          onClick={() =>
                            onChange(item.id, {
                              ...item,
                              occupies: option.value as Occupies,
                            })
                          }
                          className={cn(
                            'h-10 rounded-control border text-sm font-medium transition-colors',
                            active
                              ? 'border-brand bg-brand-soft text-brand-ink'
                              : 'border-line bg-surface text-secondary hover:bg-surface-hover',
                          )}
                        >
                          {option.label}
                        </button>
                      )
                    })}
                  </div>
                </fieldset>

                <div>
                  <label
                    htmlFor={`author-gt-note-${item.id}`}
                    className="mb-1 block text-sm font-medium text-primary"
                  >
                    备注 <span className="font-normal text-muted">（写给组员看的判断依据）</span>
                  </label>
                  <textarea
                    id={`author-gt-note-${item.id}`}
                    data-testid={`author-gt-note-${item.id}`}
                    value={item.note}
                    rows={2}
                    maxLength={200}
                    onChange={(event) =>
                      onChange(item.id, { ...item, note: event.target.value })
                    }
                    placeholder="例如：锥桶立在盲道中间；底边中心落在盲道内。"
                    className="w-full resize-y rounded-control border border-line bg-surface px-3 py-2 text-sm leading-relaxed text-primary"
                  />
                </div>

                <p className="text-sm text-muted">
                  框坐标：{item.box.map((value) => Math.round(value)).join(', ')}
                  （原图像素）。拖动画布上的四角或四边可微调。
                </p>
              </div>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}

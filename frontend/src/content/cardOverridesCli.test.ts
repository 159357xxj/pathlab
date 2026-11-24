// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-24，R5A-fix1
/**
 * 用真实的 check-content CLI 验证示例 cardOverrides：
 * 合法覆盖值应通过，不存在的卡片 id 必须非 0 退出并指出文件、目标和元素。
 */
import { spawnSync } from 'node:child_process'
import { copyFile, mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { afterEach, describe, expect, it } from 'vitest'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const FRONTEND_ROOT = path.resolve(HERE, '..', '..')
const SAMPLE_DIR = path.join(FRONTEND_ROOT, 'public', 'samples')
const TEMP_ROOT = path.join(FRONTEND_ROOT, 'test-results')
const tempDirs: string[] = []

async function createSampleFixture(
  cardOverrides: Record<string, string[]>,
): Promise<string> {
  await mkdir(TEMP_ROOT, { recursive: true })
  const targetDir = await mkdtemp(path.join(TEMP_ROOT, 'r5a-card-overrides-'))
  tempDirs.push(targetDir)

  const index = JSON.parse(
    await readFile(path.join(SAMPLE_DIR, 'index.json'), 'utf8'),
  ) as Array<Record<string, unknown>>
  const entry = index.find((item) => item.id === 'sample-01')
  if (!entry) {
    throw new Error('找不到 sample-01 的 index 条目')
  }
  const sample = JSON.parse(
    await readFile(path.join(SAMPLE_DIR, 'sample-01.json'), 'utf8'),
  ) as Record<string, unknown>
  sample.cardOverrides = cardOverrides

  await writeFile(path.join(targetDir, 'index.json'), JSON.stringify([entry]))
  await writeFile(path.join(targetDir, 'sample-01.json'), JSON.stringify(sample))
  await copyFile(
    path.join(SAMPLE_DIR, 'sample-01.jpg'),
    path.join(targetDir, 'sample-01.jpg'),
  )
  return targetDir
}

function runContentCheck(sampleDir: string) {
  return spawnSync(
    process.execPath,
    ['--experimental-strip-types', 'scripts/check-content.ts', sampleDir],
    {
      cwd: FRONTEND_ROOT,
      encoding: 'utf8',
    },
  )
}

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  )
})

describe('示例 cardOverrides 的真实 CLI 校验', () => {
  it('合法卡片 id 覆盖可以通过', async () => {
    const dir = await createSampleFixture({ g2: ['unknown-class'] })
    const result = runContentCheck(dir)
    expect(result.status).toBe(0)
    expect(result.stdout).toContain('内容校验通过')
  })

  it('不存在的卡片 id 非 0 退出，并指出文件、目标和元素', async () => {
    const dir = await createSampleFixture({
      g2: ['missed', 'not-a-card'],
    })
    const result = runContentCheck(dir)
    expect(result.status).not.toBe(0)
    expect(result.stderr).toContain('sample-01.json')
    expect(result.stderr).toContain('cardOverrides.g2[1]')
    expect(result.stderr).toContain('not-a-card')
  })
})
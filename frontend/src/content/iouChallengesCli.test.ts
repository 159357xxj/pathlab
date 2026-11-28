// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R7-fix1
/**
 * 用真实的 check-content CLI 验证 iou_challenges.json 已被接入内容检查（R7-05）：
 * 合法文件通过；坏 JSON、设计 IoU 与坐标不符都必须非 0 退出并给出中文说明。
 * 通过环境变量 PATHLAB_IOU_CHALLENGES_PATH 指向临时文件，不改仓库里的真实内容。
 */
import { spawnSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { afterEach, describe, expect, it } from 'vitest'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const FRONTEND_ROOT = path.resolve(HERE, '..', '..')
const REAL_FILE = path.join(FRONTEND_ROOT, 'src', 'content', 'iou_challenges.json')
const TEMP_ROOT = path.join(FRONTEND_ROOT, 'test-results')
const tempDirs: string[] = []

async function writeTempChallenges(content: string): Promise<string> {
  await mkdir(TEMP_ROOT, { recursive: true })
  const dir = await mkdtemp(path.join(TEMP_ROOT, 'r7-iou-'))
  tempDirs.push(dir)
  const file = path.join(dir, 'iou_challenges.json')
  await writeFile(file, content)
  return file
}

function runContentCheck(iouPath: string) {
  return spawnSync(
    process.execPath,
    ['--experimental-strip-types', 'scripts/check-content.ts'],
    {
      cwd: FRONTEND_ROOT,
      encoding: 'utf8',
      env: { ...process.env, PATHLAB_IOU_CHALLENGES_PATH: iouPath },
    },
  )
}

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  )
})

describe('iou_challenges.json 的真实 CLI 检查', () => {
  it('原文件通过，并在成功信息里报告 4 组', async () => {
    const result = runContentCheck(REAL_FILE)
    expect(result.status).toBe(0)
    expect(result.stdout).toContain('内容校验通过')
    expect(result.stdout).toContain('4 组 IoU 估计题')
  })

  it('坏 JSON 非 0 退出并指出文件', async () => {
    const file = await writeTempChallenges('{ "draft": true, "items": [ }')
    const result = runContentCheck(file)
    expect(result.status).not.toBe(0)
    expect(result.stderr).toContain('iou_challenges.json 不是有效的 JSON')
  })

  it('designIou 与坐标不符时非 0 退出并给出实际值', async () => {
    const raw = JSON.parse(await readFile(REAL_FILE, 'utf8')) as {
      items: Array<{ designIou: number }>
    }
    raw.items[2].designIou = 0.9
    const file = await writeTempChallenges(JSON.stringify(raw))
    const result = runContentCheck(file)
    expect(result.status).not.toBe(0)
    expect(result.stderr).toContain('designIou')
    expect(result.stderr).toContain('0.9')
  })

  it('框超出画板时非 0 退出', async () => {
    const raw = JSON.parse(await readFile(REAL_FILE, 'utf8')) as {
      items: Array<{ boxB: number[] }>
    }
    raw.items[0].boxB = [600, 80, 700, 280]
    const file = await writeTempChallenges(JSON.stringify(raw))
    const result = runContentCheck(file)
    expect(result.status).not.toBe(0)
    expect(result.stderr).toContain('超出 640×400')
  })
})
/**
 * 開発時のみ中間画像をディスクへ保存する
 *
 * 有効化:
 *   SAVE_INTERMEDIATES=1 npm run dev:server
 *   DEBUG_AMAZON_IMAGE=1
 *
 * 出力先:
 *   .debug/amazon-pipeline/<timestamp>_<slug>/
 *     01-bg-removed.png
 *     02-cropped.png
 *     03-resized.png
 *     04-enhanced.png
 *     05-final.jpg
 */

import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

export function isDebugDumpEnabled(): boolean {
  return (
    process.env.SAVE_INTERMEDIATES === '1' ||
    process.env.DEBUG_AMAZON_IMAGE === '1'
  )
}

function slugify(name: string): string {
  return name
    .replace(/\.[^.]+$/, '')
    .replace(/[^\w.\-()\u3040-\u30ff\u3400-\u9fff]+/g, '_')
    .slice(0, 40)
}

export interface DebugSession {
  dir: string
  /** 固定ファイル名で保存（例: 01-bg-removed.png） */
  save: (filename: string, buffer: Buffer) => Promise<void>
}

/**
 * 1 処理分のデバッグセッションを開く（無効時は null）
 */
export async function openDebugSession(
  originalName = 'image',
): Promise<DebugSession | null> {
  if (!isDebugDumpEnabled()) return null

  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const dir = path.join(
    ROOT,
    '.debug',
    'amazon-pipeline',
    `${stamp}_${slugify(originalName)}`,
  )
  await fs.mkdir(dir, { recursive: true })
  console.log(`[debugDump] writing intermediates → ${dir}`)

  return {
    dir,
    async save(filename: string, buffer: Buffer) {
      await fs.writeFile(path.join(dir, filename), buffer)
    },
  }
}

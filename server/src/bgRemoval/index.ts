/**
 * 背景除去プロバイダの解決・実行
 *
 * 差し替え:
 *   BG_REMOVAL_PROVIDER=imgly  (既定)
 *   将来: rembg / external-api 等をここに追加
 */

import { ImglyBackgroundRemover } from './imglyRemover.js'
import type {
  BackgroundRemover,
  BgRemovalProviderId,
  BgRemovalResult,
} from './types.js'

export type { BackgroundRemover, BgRemovalProviderId, BgRemovalResult }
export { ImglyBackgroundRemover }

let cached: BackgroundRemover | null = null

function resolveProviderId(): BgRemovalProviderId {
  const raw = (process.env.BG_REMOVAL_PROVIDER || 'imgly').toLowerCase()
  if (raw === 'imgly') return 'imgly'
  // 未対応 ID は imgly にフォールバック（明示 fail したい場合は throw に変更可）
  console.warn(
    `[bgRemoval] unknown provider "${raw}", falling back to imgly`,
  )
  return 'imgly'
}

/**
 * 設定に応じた BackgroundRemover を返す（シングルトン）
 * 新プロバイダ追加時はここを拡張する
 */
export function getBackgroundRemover(
  providerId: BgRemovalProviderId = resolveProviderId(),
): BackgroundRemover {
  if (cached && cached.id === providerId) return cached

  switch (providerId) {
    case 'imgly':
      cached = new ImglyBackgroundRemover()
      break
    default: {
      const _exhaustive: never = providerId
      throw new Error(`Unsupported bg removal provider: ${_exhaustive}`)
    }
  }

  return cached
}

/**
 * 背景除去を実行し、透過 PNG + メタを返す
 */
export async function runBackgroundRemoval(
  input: Buffer,
  providerId?: BgRemovalProviderId,
): Promise<BgRemovalResult> {
  const remover = getBackgroundRemover(providerId)
  const cutout = await remover.removeBackground(input)
  return {
    cutout,
    providerId: remover.id,
    providerName: remover.name,
  }
}

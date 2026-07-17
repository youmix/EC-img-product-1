/**
 * 背景除去プロバイダの共通インターフェース。
 * 将来 rembg / 外部 API 等へ差し替え可能にする。
 */

/** 新プロバイダ追加時はここに ID を足し、index.ts の switch を拡張する */
export type BgRemovalProviderId = 'imgly'

export interface BackgroundRemover {
  /** 安定した識別子（ログ・メタ用） */
  readonly id: BgRemovalProviderId
  /** 表示名 */
  readonly name: string
  /**
   * 背景を除去し、アルファ付き PNG バッファを返す。
   * @param input 回転補正済みなどの入力画像バッファ
   */
  removeBackground(input: Buffer): Promise<Buffer>
}

export interface BgRemovalResult {
  /** 透過 PNG */
  cutout: Buffer
  providerId: BgRemovalProviderId
  providerName: string
}

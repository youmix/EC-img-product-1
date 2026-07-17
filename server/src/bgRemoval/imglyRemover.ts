/**
 * @imgly/background-removal-node による AI 前景抽出
 *
 * 注意:
 * - 白い商品・細い持ち手などは精度が落ちることがある
 * - 初回は ONNX モデルのダウンロードが発生する
 * - スクリーンショットではなく、可能なら元の商品写真を入力すること
 *
 * 実装メモ:
 * - 生 Buffer を渡すと Blob type が空になり "Unsupported format" になるため、
 *   必ず MIME 付き Blob（image/png）として渡す
 */

import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { pathToFileURL } from 'node:url'
import { removeBackground } from '@imgly/background-removal-node'
import sharp from 'sharp'
import type { BackgroundRemover } from './types.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '../../..')

/** モデル資産のローカルパス（本番は自己ホスト推奨） */
function defaultPublicPath(): string {
  const assetDir = path.join(
    ROOT,
    'node_modules',
    '@imgly',
    'background-removal-node',
    'dist',
  )
  // file URL + trailing slash（ライブラリ仕様）
  return `${pathToFileURL(assetDir).href}/`
}

export type ImglyModel = 'small' | 'medium'

export interface ImglyRemoverOptions {
  model?: ImglyModel
  debug?: boolean
  publicPath?: string
}

export class ImglyBackgroundRemover implements BackgroundRemover {
  readonly id = 'imgly' as const
  readonly name = '@imgly/background-removal-node'

  private readonly model: ImglyModel
  private readonly debug: boolean
  private readonly publicPath: string
  private readyLogged = false

  constructor(options: ImglyRemoverOptions = {}) {
    this.model =
      options.model ??
      (process.env.BG_REMOVAL_MODEL === 'small' ? 'small' : 'medium')
    this.debug = options.debug ?? process.env.BG_REMOVAL_DEBUG === '1'
    this.publicPath = options.publicPath ?? defaultPublicPath()
  }

  async removeBackground(input: Buffer): Promise<Buffer> {
    if (!this.readyLogged) {
      console.log(
        `[bgRemoval:imgly] model=${this.model} publicPath=${this.publicPath}`,
      )
      this.readyLogged = true
    }

    // imgly の imageDecode は blob.type を参照する。Buffer 直渡しは type 空で失敗するため
    // PNG に正規化して MIME 付き Blob で渡す。
    const pngBuffer = await sharp(input).png().toBuffer()
    const sourceBlob = new Blob([new Uint8Array(pngBuffer)], {
      type: 'image/png',
    })

    const resultBlob = await removeBackground(sourceBlob, {
      publicPath: this.publicPath,
      debug: this.debug,
      model: this.model,
      output: {
        format: 'image/png',
        quality: 1,
      },
      progress: (key, current, total) => {
        if (total > 0 && current === total) {
          console.log(`[bgRemoval:imgly] downloaded ${key}`)
        } else if (this.debug) {
          console.log(`[bgRemoval:imgly] ${key}: ${current}/${total}`)
        }
      },
    })

    const ab = await resultBlob.arrayBuffer()
    return Buffer.from(ab)
  }
}

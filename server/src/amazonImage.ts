/**
 * Amazon 商品メイン画像パイプライン（クリーン版）
 *
 * 方針: 後処理を最小限にし、AI 切り抜き結果をなるべくそのまま使う。
 * 過度な輪郭掃除・白リフト・flood-fill は画質を汚すため行わない。
 *
 * 1. rotate
 * 2. AI 背景除去
 * 3. ごく薄いアルファのみ除去（ノイズ）
 * 4. アルファ bbox → extract
 * 5. 長辺 85% resize
 * 6. #FFFFFF キャンバス中央合成
 * 7. 背景のほぼ白だけ 255 固定
 * 8. JPEG/PNG
 */

import sharp from 'sharp'
import { getAlphaBoundingBox } from './alphaBbox.js'
import { runBackgroundRemoval } from './bgRemoval/index.js'
import type { BgRemovalProviderId } from './bgRemoval/types.js'
import { openDebugSession } from './debugDump.js'
import type { OutputFormat } from './filename.js'

export const PURE_WHITE = { r: 255, g: 255, b: 255 } as const
export const PURE_WHITE_HEX = '#FFFFFF'

export interface AmazonProcessOptions {
  canvasSize?: number
  objectRatio?: number
  format?: OutputFormat
  jpegQuality?: number
  bgProvider?: BgRemovalProviderId
  skipBgRemoval?: boolean
  /** @deprecated 強処理は廃止。互換のため残すが無視される */
  skipEdgeCleanup?: boolean
  alphaThreshold?: number
  originalName?: string
}

export interface AmazonProcessResult {
  buffer: Buffer
  width: number
  height: number
  format: OutputFormat
  mimeType: string
  meta: {
    canvasSize: number
    maxObjectSize: number
    objectWidth: number
    objectHeight: number
    objectFillRatio: number
    subjectWidth?: number
    subjectHeight?: number
    inputWidth?: number
    inputHeight?: number
    bgRemoved: boolean
    bgProviderId?: BgRemovalProviderId
    bgProviderName?: string
    alphaCropped: boolean
    bbox?: { left: number; top: number; width: number; height: number }
    edgeCleaned: boolean
    background: typeof PURE_WHITE_HEX
    debugDir?: string
  }
}

const DEFAULTS = {
  canvasSize: 2000,
  objectRatio: 0.85,
  format: 'jpeg' as OutputFormat,
  jpegQuality: 95,
  /** bbox / ノイズ用。高くしすぎると細いパーツが落ちる */
  alphaThreshold: 12,
}

export function calcObjectSizeFor85Rule(
  subjectWidth: number,
  subjectHeight: number,
  canvasSize: number,
  objectRatio: number,
): { width: number; height: number; targetLongSide: number } {
  const w = Math.max(1, subjectWidth)
  const h = Math.max(1, subjectHeight)
  const targetLongSide = Math.round(canvasSize * objectRatio)
  const longSide = Math.max(w, h)
  const scale = targetLongSide / longSide
  return {
    width: Math.max(1, Math.round(w * scale)),
    height: Math.max(1, Math.round(h * scale)),
    targetLongSide,
  }
}

/**
 * アルファが極薄い画素だけ完全透明にする（点ノイズ対策）。
 * 半透明の商品エッジは残す。
 */
async function hardThresholdAlpha(
  inputPng: Buffer,
  floor: number,
): Promise<Buffer> {
  const { data, info } = await sharp(inputPng)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  const { width, height, channels } = info
  if (channels < 4) {
    return sharp(inputPng).ensureAlpha().png().toBuffer()
  }

  const out = Buffer.from(data)
  for (let i = 0; i < out.length; i += 4) {
    if (out[i + 3] <= floor) {
      out[i] = 0
      out[i + 1] = 0
      out[i + 2] = 0
      out[i + 3] = 0
    }
  }

  return sharp(out, {
    raw: { width, height, channels: 4 },
  })
    .png()
    .toBuffer()
}

/**
 * 背景のほぼ白だけ #FFFFFF に（画素単位・flood なし）
 */
async function snapNearWhiteBackground(rgbBuffer: Buffer): Promise<Buffer> {
  const { data, info } = await sharp(rgbBuffer)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  const { width, height, channels } = info
  const out = Buffer.from(data)

  for (let i = 0; i < out.length; i += channels) {
    const r = out[i]
    const g = out[i + 1]
    const b = out[i + 2]
    const minC = Math.min(r, g, b)
    const maxC = Math.max(r, g, b)
    // 十分白く低彩度のみ → 純白（商品の影・質感は触らない）
    if (minC >= 250 && maxC - minC <= 4) {
      out[i] = 255
      out[i + 1] = 255
      out[i + 2] = 255
    }
  }

  return sharp(out, { raw: { width, height, channels } })
    .png()
    .toBuffer()
}

export async function makeAmazonMainImage(
  input: Buffer,
  options: AmazonProcessOptions = {},
): Promise<AmazonProcessResult> {
  const canvasSize = options.canvasSize ?? DEFAULTS.canvasSize
  const objectRatio = options.objectRatio ?? DEFAULTS.objectRatio
  const format = options.format ?? DEFAULTS.format
  const jpegQuality = options.jpegQuality ?? DEFAULTS.jpegQuality
  const alphaThreshold = options.alphaThreshold ?? DEFAULTS.alphaThreshold
  const maxObjectSize = Math.round(canvasSize * objectRatio)

  const debug = await openDebugSession(options.originalName ?? 'image')
  const inputMeta = await sharp(input).metadata()

  // 1. EXIF 回転
  const rotated = await sharp(input).rotate().toBuffer()

  // 2. AI 背景除去
  let cutout: Buffer
  let bgRemoved = false
  let bgProviderId: BgRemovalProviderId | undefined
  let bgProviderName: string | undefined

  if (options.skipBgRemoval) {
    cutout = await sharp(rotated).ensureAlpha().png().toBuffer()
  } else {
    const bg = await runBackgroundRemoval(rotated, options.bgProvider)
    cutout = bg.cutout
    bgRemoved = true
    bgProviderId = bg.providerId
    bgProviderName = bg.providerName
  }
  await debug?.save('01-bg-removed.png', cutout)

  // 3. 極薄アルファノイズのみ除去（強処理なし）
  cutout = await hardThresholdAlpha(cutout, alphaThreshold)
  await debug?.save('01b-alpha-threshold.png', cutout)

  // 4. アルファ bbox → extract
  const bbox = await getAlphaBoundingBox(cutout, alphaThreshold)
  if (!bbox) {
    throw new Error('前景を検出できませんでした（アルファ bbox が空です）')
  }

  const cropped = await sharp(cutout).extract(bbox).png().toBuffer()
  await debug?.save('02-cropped.png', cropped)

  const subjectMeta = await sharp(cropped).metadata()
  const subjectWidth = subjectMeta.width ?? bbox.width
  const subjectHeight = subjectMeta.height ?? bbox.height

  // 5. 85% ルール
  const resized = await sharp(cropped)
    .resize(maxObjectSize, maxObjectSize, {
      fit: 'inside',
      withoutEnlargement: false,
      kernel: sharp.kernel.lanczos3,
    })
    .png()
    .toBuffer()
  await debug?.save('03-resized.png', resized)

  const resizedMeta = await sharp(resized).metadata()
  const objectWidth = resizedMeta.width ?? maxObjectSize
  const objectHeight = resizedMeta.height ?? maxObjectSize

  // 6. 色補正なし（AI 結果を尊重）— デバッグ用に同名で保存
  await debug?.save('04-enhanced.png', resized)

  // 7. 純白キャンバス中央合成
  // flatten でアルファを白に正しく合成（半透明のにじみを安定させる）
  const subjectOnWhite = await sharp(resized)
    .flatten({ background: { r: 255, g: 255, b: 255 } })
    .png()
    .toBuffer()

  const composited = await sharp({
    create: {
      width: canvasSize,
      height: canvasSize,
      channels: 3,
      background: { r: 255, g: 255, b: 255 },
    },
  })
    .composite([{ input: subjectOnWhite, gravity: 'centre' }])
    .png({ force: true })
    .toBuffer()

  // 8. 背景のほぼ白だけスナップ
  const pureBg = await snapNearWhiteBackground(composited)

  // 9. 出力
  let buffer: Buffer
  let mimeType: string

  if (format === 'png') {
    buffer = await sharp(pureBg).png({ compressionLevel: 9, force: true }).toBuffer()
    mimeType = 'image/png'
    await debug?.save('05-final.png', buffer)
  } else {
    buffer = await sharp(pureBg)
      .jpeg({
        quality: jpegQuality,
        mozjpeg: true,
        chromaSubsampling: '4:4:4',
        force: true,
      })
      .toBuffer()
    mimeType = 'image/jpeg'
    await debug?.save('05-final.jpg', buffer)
  }

  const objectFillRatio = Math.max(objectWidth, objectHeight) / canvasSize

  return {
    buffer,
    width: canvasSize,
    height: canvasSize,
    format,
    mimeType,
    meta: {
      canvasSize,
      maxObjectSize,
      objectWidth,
      objectHeight,
      objectFillRatio: Math.round(objectFillRatio * 1000) / 1000,
      subjectWidth,
      subjectHeight,
      inputWidth: inputMeta.width,
      inputHeight: inputMeta.height,
      bgRemoved,
      bgProviderId,
      bgProviderName,
      alphaCropped: true,
      bbox,
      edgeCleaned: false,
      background: PURE_WHITE_HEX,
      debugDir: debug?.dir,
    },
  }
}

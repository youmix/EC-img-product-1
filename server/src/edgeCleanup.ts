/**
 * 背景除去後の輪郭クリーンアップ（控えめ版）
 *
 * - 極端に薄いアルファのゴミだけ除去
 * - 持ち手「穴」に残る不透明フラットグレーのみ閉じた領域として除去
 * - 半透明の商品エッジ（ストラップ等）は削らない
 */

import sharp from 'sharp'

export interface EdgeCleanupOptions {
  alphaFloor?: number
}

function chromaOf(r: number, g: number, b: number): number {
  return Math.max(r, g, b) - Math.min(r, g, b)
}

function lumaOf(r: number, g: number, b: number): number {
  return 0.299 * r + 0.587 * g + 0.114 * b
}

function clearPixel(out: Buffer, i: number) {
  out[i] = 0
  out[i + 1] = 0
  out[i + 2] = 0
  out[i + 3] = 0
}

/**
 * 持ち手穴に典型的な「フラットな不透明グレー」か。
 * オフホワイト商品・半透明エッジは含めない（削りすぎ防止）。
 */
function isOpaqueFlatGrayFill(
  r: number,
  g: number,
  b: number,
  a: number,
): boolean {
  if (a < 250) return false // 半透明エッジは触らない
  const chroma = chromaOf(r, g, b)
  const luma = lumaOf(r, g, b)
  const minC = Math.min(r, g, b)
  // 中間グレーのみ（白商品 230+ や影のごく薄いグレーは除外）
  return chroma <= 12 && luma >= 175 && luma <= 220 && minC <= 220
}

/**
 * 閉じた不透明グレー穴だけ透明化（外周と非連結な成分）
 */
async function clearEnclosedGrayHoles(
  inputPng: Buffer,
  alphaFloor: number,
): Promise<Buffer> {
  const { data, info } = await sharp(inputPng)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  const { width, height, channels } = info
  if (channels < 4) return inputPng

  const out = Buffer.from(data)
  const n = width * height
  const exterior = new Uint8Array(n)
  const queue = new Int32Array(n)
  let qh = 0
  let qt = 0

  const push = (p: number) => {
    if (exterior[p]) return
    exterior[p] = 1
    queue[qt++] = p
  }

  // 外周から「透明」だけを背景として flood（商品は絶対に踏まない）
  const isTransparent = (p: number) => out[p * 4 + 3] <= alphaFloor

  for (let x = 0; x < width; x++) {
    if (isTransparent(x)) push(x)
    if (isTransparent((height - 1) * width + x)) push((height - 1) * width + x)
  }
  for (let y = 0; y < height; y++) {
    if (isTransparent(y * width)) push(y * width)
    if (isTransparent(y * width + width - 1)) push(y * width + width - 1)
  }

  const neigh = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const

  while (qh < qt) {
    const p = queue[qh++]
    const x = p % width
    const y = (p / width) | 0
    for (const [dx, dy] of neigh) {
      const nx = x + dx
      const ny = y + dy
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue
      const np = ny * width + nx
      if (exterior[np]) continue
      // 外側背景: 透明、または外側に繋がる薄いノイズのみ
      const a = out[np * 4 + 3]
      if (a <= alphaFloor) push(np)
    }
  }

  // フラットグレーの連結成分を調べ、外周透明に繋がらないものだけ消す
  const seen = new Uint8Array(n)
  for (let p = 0; p < n; p++) {
    if (seen[p]) continue
    const i = p * 4
    if (
      !isOpaqueFlatGrayFill(out[i], out[i + 1], out[i + 2], out[i + 3])
    ) {
      continue
    }

    // BFS 成分
    qh = 0
    qt = 0
    const component: number[] = []
    seen[p] = 1
    queue[qt++] = p
    let touchesExteriorTransparent = false
    let size = 0

    while (qh < qt) {
      const cp = queue[qh++]
      component.push(cp)
      size++
      const cx = cp % width
      const cy = (cp / width) | 0

      for (const [dx, dy] of neigh) {
        const nx = cx + dx
        const ny = cy + dy
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue
        const np = ny * width + nx

        // 隣接が外側透明に到達済み → このグレーは「外側の影」なので残す
        if (exterior[np] || out[np * 4 + 3] <= alphaFloor) {
          touchesExteriorTransparent = true
        }

        if (seen[np]) continue
        const ni = np * 4
        if (
          isOpaqueFlatGrayFill(out[ni], out[ni + 1], out[ni + 2], out[ni + 3])
        ) {
          seen[np] = 1
          queue[qt++] = np
        }
      }
    }

    // 閉じた穴のみ、かつ極端に大きくない（画像の 15% 未満）
    const maxHole = Math.floor(n * 0.15)
    if (!touchesExteriorTransparent && size > 20 && size < maxHole) {
      for (const cp of component) {
        clearPixel(out, cp * 4)
      }
    }
  }

  return sharp(out, {
    raw: { width, height, channels: 4 },
  })
    .png()
    .toBuffer()
}

/**
 * 控えめな輪郭クリーンアップ
 */
export async function cleanupCutoutEdges(
  inputPng: Buffer,
  options: EdgeCleanupOptions = {},
): Promise<Buffer> {
  const alphaFloor = options.alphaFloor ?? 10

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
    const a = out[i + 3]

    // ごく薄いノイズのみ除去（ストラップの半透明エッジは残す）
    if (a <= alphaFloor) {
      clearPixel(out, i)
      continue
    }

    // かなり薄いアルファ + 低彩度の明るいゴミだけ落とす
    if (a < 40) {
      const r = out[i]
      const g = out[i + 1]
      const b = out[i + 2]
      if (chromaOf(r, g, b) <= 25 && lumaOf(r, g, b) >= 180) {
        clearPixel(out, i)
      }
    }
  }

  const pass1 = await sharp(out, {
    raw: { width, height, channels: 4 },
  })
    .png()
    .toBuffer()

  // 持ち手内側の閉じたフラットグレー穴のみ
  return clearEnclosedGrayHoles(pass1, alphaFloor)
}

/**
 * 白リフト（控えめ）
 */
export async function liftNearWhiteProduct(
  rgbaPng: Buffer,
  options?: {
    minAlpha?: number
    minChannel?: number
    maxChroma?: number
    strength?: number
  },
): Promise<Buffer> {
  const minAlpha = options?.minAlpha ?? 220
  const minChannel = options?.minChannel ?? 225
  const maxChroma = options?.maxChroma ?? 14
  const strength = options?.strength ?? 0.25

  const { data, info } = await sharp(rgbaPng)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  const { width, height, channels } = info
  if (channels < 4) return rgbaPng

  const out = Buffer.from(data)
  const lift = (c: number) =>
    Math.min(255, Math.round(c + (255 - c) * strength))

  for (let i = 0; i < out.length; i += 4) {
    const a = out[i + 3]
    if (a < minAlpha) continue
    const r = out[i]
    const g = out[i + 1]
    const b = out[i + 2]
    const maxC = Math.max(r, g, b)
    const minC = Math.min(r, g, b)
    if (minC < minChannel) continue
    if (maxC - minC > maxChroma) continue
    out[i] = lift(r)
    out[i + 1] = lift(g)
    out[i + 2] = lift(b)
  }

  return sharp(out, {
    raw: { width, height, channels: 4 },
  })
    .png()
    .toBuffer()
}

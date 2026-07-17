/**
 * アルファチャンネル基準の bounding box 計算
 *
 * sharp の trim() は白い商品・半透明境界で不安定なため、
 * 背景除去後の透過 PNG ではこちらを使う。
 */

import sharp from 'sharp'

export interface AlphaBoundingBox {
  left: number
  top: number
  width: number
  height: number
}

/**
 * 透過 PNG から alpha > threshold の画素を走査し、前景 bbox を返す。
 * 前景が無い場合は null。
 */
export async function getAlphaBoundingBox(
  imageBuffer: Buffer,
  alphaThreshold = 8,
): Promise<AlphaBoundingBox | null> {
  const { data, info } = await sharp(imageBuffer)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  const { width, height, channels } = info
  const alphaIndex = channels - 1

  let minX = width
  let minY = height
  let maxX = -1
  let maxY = -1

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * channels
      const alpha = data[idx + alphaIndex]

      if (alpha > alphaThreshold) {
        if (x < minX) minX = x
        if (y < minY) minY = y
        if (x > maxX) maxX = x
        if (y > maxY) maxY = y
      }
    }
  }

  if (maxX === -1 || maxY === -1) {
    return null
  }

  return {
    left: minX,
    top: minY,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
  }
}

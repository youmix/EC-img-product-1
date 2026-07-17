/**
 * 日時付きファイル名ユーティリティ
 * 例: 20260717_143022_item01.jpg
 * 重複時: 20260717_143022_123_item01.jpg
 */

export function formatTimestamp(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return (
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}` +
    `_${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
  )
}

export function formatMillis(date: Date = new Date()): string {
  return String(date.getMilliseconds()).padStart(3, '0')
}

/** 元ファイル名から拡張子を除いたベース名を安全化 */
export function sanitizeBaseName(originalName: string): string {
  const base = originalName.replace(/\.[^.]+$/, '') || 'image'
  return base
    .replace(/[^\w.\-()\u3040-\u30ff\u3400-\u9fff\s]/g, '_')
    .replace(/\s+/g, '_')
    .slice(0, 80)
}

export type OutputFormat = 'jpeg' | 'png'

export function extensionForFormat(format: OutputFormat): string {
  return format === 'png' ? 'png' : 'jpg'
}

/**
 * YYYYMMDD_HHMMSS[_ms]_元ファイル名.拡張子
 * uniqueSuffix を渡すとミリ秒 or 連番で重複回避
 */
export function buildProcessedFilename(
  originalName: string,
  format: OutputFormat,
  options?: { date?: Date; uniqueSuffix?: string | number },
): string {
  const date = options?.date ?? new Date()
  const ts = formatTimestamp(date)
  const base = sanitizeBaseName(originalName)
  const ext = extensionForFormat(format)
  const suffix =
    options?.uniqueSuffix !== undefined && options.uniqueSuffix !== ''
      ? `_${options.uniqueSuffix}`
      : ''
  return `${ts}${suffix}_${base}.${ext}`
}

export function buildZipFilename(date: Date = new Date()): string {
  return `images_${formatTimestamp(date)}.zip`
}

/** 同一バッチ内でファイル名がぶつからないようにする */
export function makeUniqueFilenameFactory(format: OutputFormat, date = new Date()) {
  const used = new Map<string, number>()
  let seq = 0

  return (originalName: string): string => {
    seq += 1
    let name = buildProcessedFilename(originalName, format, { date })
    if (!used.has(name)) {
      used.set(name, 1)
      return name
    }
    // ミリ秒 + 連番で回避
    name = buildProcessedFilename(originalName, format, {
      date,
      uniqueSuffix: `${formatMillis(date)}_${seq}`,
    })
    while (used.has(name)) {
      seq += 1
      name = buildProcessedFilename(originalName, format, {
        date,
        uniqueSuffix: `${formatMillis(date)}_${seq}`,
      })
    }
    used.set(name, 1)
    return name
  }
}

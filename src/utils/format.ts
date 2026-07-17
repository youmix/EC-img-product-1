/** Format as YYYYMMDD_HHMMSS */
export function formatTimestamp(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return (
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}` +
    `_${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
  )
}

/** Build download filename: YYYYMMDD_HHMMSS_<originalName> */
export function buildDownloadFilename(originalName: string, date: Date = new Date()): string {
  return `${formatTimestamp(date)}_${originalName}`
}

/** ZIP download filename: images_YYYYMMDD_HHMMSS.zip */
export function buildZipFilename(date: Date = new Date()): string {
  return `images_${formatTimestamp(date)}.zip`
}

export function truncateFilename(name: string, maxLen = 22): string {
  if (name.length <= maxLen) return name
  const extIdx = name.lastIndexOf('.')
  if (extIdx <= 0) return `${name.slice(0, maxLen - 1)}…`
  const ext = name.slice(extIdx)
  const baseMax = maxLen - ext.length - 1
  if (baseMax < 4) return `${name.slice(0, maxLen - 1)}…`
  return `${name.slice(0, baseMax)}…${ext}`
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

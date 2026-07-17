import {
  ACCEPTED_EXTENSIONS,
  ACCEPTED_MIME_TYPES,
  MAX_FILES,
  MAX_TOTAL_BYTES,
} from '../types/image'
import { formatBytes } from './format'

function hasAcceptedExtension(name: string): boolean {
  const lower = name.toLowerCase()
  return ACCEPTED_EXTENSIONS.some((ext) => lower.endsWith(ext))
}

export function isAcceptedImageFile(file: File): boolean {
  const mimeOk = (ACCEPTED_MIME_TYPES as readonly string[]).includes(file.type)
  // Some browsers leave type empty; fall back to extension
  if (file.type && !mimeOk) return false
  if (!file.type) return hasAcceptedExtension(file.name)
  return mimeOk || hasAcceptedExtension(file.name)
}

export interface ValidateResult {
  accepted: File[]
  rejected: { name: string; reason: string }[]
  errors: string[]
}

export function validateIncomingFiles(
  files: FileList | File[],
  currentCount: number,
  currentTotalBytes: number,
): ValidateResult {
  const list = Array.from(files)
  const accepted: File[] = []
  const rejected: { name: string; reason: string }[] = []
  const errors: string[] = []

  let count = currentCount
  let totalBytes = currentTotalBytes

  for (const file of list) {
    if (!isAcceptedImageFile(file)) {
      rejected.push({
        name: file.name,
        reason: '対応形式は jpg / png / webp のみです',
      })
      continue
    }

    if (count >= MAX_FILES) {
      rejected.push({
        name: file.name,
        reason: `最大 ${MAX_FILES} ファイルまでです`,
      })
      continue
    }

    if (totalBytes + file.size > MAX_TOTAL_BYTES) {
      rejected.push({
        name: file.name,
        reason: `合計サイズ上限 ${formatBytes(MAX_TOTAL_BYTES)} を超えます`,
      })
      continue
    }

    accepted.push(file)
    count += 1
    totalBytes += file.size
  }

  if (rejected.length > 0) {
    const sample = rejected
      .slice(0, 3)
      .map((r) => `${r.name}: ${r.reason}`)
      .join(' / ')
    const more = rejected.length > 3 ? ` 他${rejected.length - 3}件` : ''
    errors.push(`除外されたファイルがあります — ${sample}${more}`)
  }

  if (list.length > 0 && accepted.length === 0 && rejected.length === 0) {
    errors.push('有効な画像ファイルがありません')
  }

  return { accepted, rejected, errors }
}

import type { ImageMeta, OutputFormat } from '../types/image'

export interface ProcessSuccessResult {
  clientId: string | null
  originalName: string
  outputName: string
  success: true
  mimeType: string
  format: OutputFormat
  width: number
  height: number
  data: string
  size: number
  meta: ImageMeta
}

export interface ProcessErrorResult {
  clientId: string | null
  originalName: string
  success: false
  error: string
}

export type ProcessResult = ProcessSuccessResult | ProcessErrorResult

export interface ProcessResponse {
  results: ProcessResult[]
  summary: {
    total: number
    succeeded: number
    failed: number
    format: OutputFormat
    canvasSize: number
  }
  error?: string
}

export async function processImagesApi(
  files: File[],
  clientIds: string[],
  options: {
    format: OutputFormat
    canvasSize: number
  },
): Promise<ProcessResponse> {
  const form = new FormData()
  for (const file of files) {
    form.append('images', file)
  }
  form.append('clientIds', JSON.stringify(clientIds))
  form.append('format', options.format)
  form.append('canvasSize', String(options.canvasSize))
  form.append('objectRatio', '0.85')

  const res = await fetch('/api/process', {
    method: 'POST',
    body: form,
  })

  let body: ProcessResponse
  try {
    body = (await res.json()) as ProcessResponse
  } catch {
    throw new Error(`サーバー応答の解析に失敗しました (HTTP ${res.status})`)
  }

  if (!res.ok) {
    throw new Error(body.error || `処理APIエラー (HTTP ${res.status})`)
  }

  return body
}

export function base64ToObjectUrl(base64: string, mimeType: string): string {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  const blob = new Blob([bytes], { type: mimeType })
  return URL.createObjectURL(blob)
}

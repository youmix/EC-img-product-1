export type ImageStatus = 'processing' | 'success' | 'error'

export type OutputFormat = 'jpeg' | 'png'

export type ExifData = Record<string, string | number | boolean | null>

export interface ImageMeta {
  canvasSize?: number
  maxObjectSize?: number
  objectWidth?: number
  objectHeight?: number
  objectFillRatio?: number
  subjectWidth?: number
  subjectHeight?: number
  inputWidth?: number
  inputHeight?: number
  bgRemoved?: boolean
  bgProviderId?: string
  bgProviderName?: string
  alphaCropped?: boolean
  bbox?: { left: number; top: number; width: number; height: number }
  edgeCleaned?: boolean
  background?: string
  debugDir?: string
}

export interface ImageItem {
  id: string
  originalName: string
  downloadName?: string
  mimeType: string
  size: number
  status: ImageStatus
  errorMessage?: string
  thumbnailUrl?: string
  processedUrl?: string
  sourcePreviewUrl?: string
  selected: boolean
  exif: ExifData | null
  meta?: ImageMeta
}

export interface ToastMessage {
  id: string
  type: 'error' | 'success' | 'info'
  message: string
}

export const ACCEPTED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const

export const ACCEPTED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'] as const

export const MAX_FILES = 50
export const MAX_TOTAL_BYTES = 100 * 1024 * 1024

export const DEFAULT_OUTPUT_FORMAT: OutputFormat = 'jpeg'
export const DEFAULT_CANVAS_SIZE = 2000

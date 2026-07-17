/**
 * Amazon 商品画像バッチ処理 API
 *
 * POST /api/process  — 複数画像を sharp で処理
 * GET  /api/health   — ヘルスチェック
 * 本番時は dist/ を静的配信
 */

import cors from 'cors'
import express from 'express'
import multer from 'multer'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { makeAmazonMainImage } from './amazonImage.js'
import {
  makeUniqueFilenameFactory,
  type OutputFormat,
} from './filename.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '../..')
const DIST = path.join(ROOT, 'dist')

const PORT = Number(process.env.PORT) || 3001
const MAX_FILES = 50
const MAX_FILE_SIZE = 25 * 1024 * 1024 // 1ファイル 25MB
const MAX_TOTAL_HINT = 100 * 1024 * 1024

const ACCEPTED_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/jpg',
])

const app = express()

app.use(
  cors({
    origin: process.env.CORS_ORIGIN?.split(',') ?? true,
  }),
)
app.use(express.json({ limit: '1mb' }))

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: MAX_FILES,
    fileSize: MAX_FILE_SIZE,
  },
  fileFilter(_req, file, cb) {
    const mimeOk = ACCEPTED_MIME.has(file.mimetype)
    const name = file.originalname.toLowerCase()
    const extOk = /\.(jpe?g|png|webp)$/.test(name)
    if (mimeOk || extOk) {
      cb(null, true)
    } else {
      cb(new Error(`非対応のファイル形式です: ${file.originalname}`))
    }
  },
})

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'amazon-image-processor',
    version: '3.3.0',
    bgRemoval: process.env.BG_REMOVAL_PROVIDER || 'imgly',
    crop: 'alpha-bbox',
  })
})

export interface ProcessItemSuccess {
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
  meta: AmazonProcessMeta
}

/** makeAmazonMainImage の meta をそのまま返す */
type AmazonProcessMeta = Awaited<
  ReturnType<typeof makeAmazonMainImage>
>['meta']

export interface ProcessItemError {
  clientId: string | null
  originalName: string
  success: false
  error: string
}

export type ProcessItemResult = ProcessItemSuccess | ProcessItemError

function parseFormat(raw: unknown): OutputFormat {
  return raw === 'png' ? 'png' : 'jpeg'
}

function parsePositiveInt(raw: unknown, fallback: number, max: number): number {
  const n = Number(raw)
  if (!Number.isFinite(n) || n <= 0) return fallback
  return Math.min(Math.round(n), max)
}

app.post('/api/process', (req, res) => {
  upload.array('images', MAX_FILES)(req, res, async (err: unknown) => {
    if (err) {
      const message =
        err instanceof Error ? err.message : 'アップロードに失敗しました'
      console.error('[upload]', message)
      res.status(400).json({ error: message })
      return
    }

    const files = req.files as Express.Multer.File[] | undefined
    if (!files || files.length === 0) {
      res.status(400).json({ error: '画像ファイルがありません' })
      return
    }

    const totalSize = files.reduce((s, f) => s + f.size, 0)
    if (totalSize > MAX_TOTAL_HINT) {
      res.status(400).json({
        error: `合計サイズが上限（100MB）を超えています`,
      })
      return
    }

    const format = parseFormat(req.body?.format)
    const canvasSize = parsePositiveInt(req.body?.canvasSize, 2000, 4000)
    const objectRatio = Math.min(
      Math.max(Number(req.body?.objectRatio) || 0.85, 0.5),
      0.95,
    )

    let clientIds: (string | null)[] = []
    if (typeof req.body?.clientIds === 'string') {
      try {
        const parsed = JSON.parse(req.body.clientIds) as unknown
        if (Array.isArray(parsed)) {
          clientIds = parsed.map((id) => (typeof id === 'string' ? id : null))
        }
      } catch {
        clientIds = []
      }
    }

    const nextName = makeUniqueFilenameFactory(format)
    const results: ProcessItemResult[] = []

    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      const clientId = clientIds[i] ?? null
      const originalName = file.originalname || `image_${i + 1}`

      try {
        const processed = await makeAmazonMainImage(file.buffer, {
          format,
          canvasSize,
          objectRatio,
          originalName,
        })
        const outputName = nextName(originalName)

        results.push({
          clientId,
          originalName,
          outputName,
          success: true,
          mimeType: processed.mimeType,
          format: processed.format,
          width: processed.width,
          height: processed.height,
          data: processed.buffer.toString('base64'),
          size: processed.buffer.length,
          meta: processed.meta,
        })
      } catch (processErr) {
        console.error(`[process] ${originalName}:`, processErr)
        results.push({
          clientId,
          originalName,
          success: false,
          error:
            processErr instanceof Error
              ? processErr.message
              : '画像処理に失敗しました',
        })
      }
    }

    const succeeded = results.filter((r) => r.success).length
    const failed = results.length - succeeded

    res.json({
      results,
      summary: {
        total: results.length,
        succeeded,
        failed,
        format,
        canvasSize,
      },
    })
  })
})

if (process.env.NODE_ENV === 'production') {
  app.use(express.static(DIST))
  app.get(/^(?!\/api).*/, (_req, res) => {
    res.sendFile(path.join(DIST, 'index.html'))
  })
}

app.use(
  (
    err: Error,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    console.error('[server]', err)
    res.status(500).json({ error: err.message || 'Internal Server Error' })
  },
)

app.listen(PORT, () => {
  console.log(
    `[server] Amazon image processor listening on http://localhost:${PORT}`,
  )
  if (process.env.NODE_ENV === 'production') {
    console.log(`[server] Serving static files from ${DIST}`)
  }
})

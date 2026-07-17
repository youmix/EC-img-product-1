import { useCallback, useRef, useState, type DragEvent, type ChangeEvent } from 'react'
import { useAppSelector } from '../hooks/redux'
import { useImageProcessor } from '../hooks/useImageProcessor'
import { MAX_FILES, MAX_TOTAL_BYTES } from '../types/image'
import { formatBytes } from '../utils/format'

export function DropZone() {
  const { processFiles } = useImageProcessor()
  const isProcessingBatch = useAppSelector((s) => s.images.isProcessingBatch)
  const items = useAppSelector((s) => s.images.items)
  const [isDragging, setIsDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const dragDepth = useRef(0)

  const onDragEnter = useCallback((e: DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    dragDepth.current += 1
    setIsDragging(true)
  }, [])

  const onDragLeave = useCallback((e: DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    dragDepth.current -= 1
    if (dragDepth.current <= 0) {
      dragDepth.current = 0
      setIsDragging(false)
    }
  }, [])

  const onDragOver = useCallback((e: DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
  }, [])

  const onDrop = useCallback(
    (e: DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      dragDepth.current = 0
      setIsDragging(false)
      if (e.dataTransfer.files?.length) {
        void processFiles(e.dataTransfer.files)
      }
    },
    [processFiles],
  )

  const onChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      if (e.target.files?.length) {
        void processFiles(e.target.files)
      }
      e.target.value = ''
    },
    [processFiles],
  )

  const totalBytes = items.reduce((s, i) => s + i.size, 0)
  const processingCount = items.filter((i) => i.status === 'processing').length

  return (
    <div
      onDragEnter={onDragEnter}
      onDragLeave={onDragLeave}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onClick={() => !isProcessingBatch && inputRef.current?.click()}
      className={[
        'relative cursor-pointer rounded-2xl border-2 border-dashed p-10 text-center transition-colors',
        isDragging
          ? 'border-blue-400 bg-gray-100'
          : 'border-slate-300 bg-white hover:bg-gray-100',
        isProcessingBatch ? 'pointer-events-none opacity-80' : '',
      ].join(' ')}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          inputRef.current?.click()
        }
      }}
      aria-label="画像をドラッグ＆ドロップ、またはクリックして選択"
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
        multiple
        className="hidden"
        onChange={onChange}
      />

      {isProcessingBatch ? (
        <div className="flex flex-col items-center gap-3 py-4">
          <Spinner />
          <p className="text-sm font-medium text-slate-700">処理中...</p>
          <p className="text-xs text-slate-500">
            AI 背景除去 + Amazon 向け補正中（初回はモデル取得で時間がかかります）
            {processingCount > 0 ? `（残り ${processingCount} 件）` : ''}
          </p>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2">
          <div className="mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-2xl">
            📦
          </div>
          <p className="text-base font-semibold text-slate-800">
            商品画像をドラッグ＆ドロップ
          </p>
          <p className="text-sm text-slate-500">
            またはクリックして選択（jpg / png / webp）
          </p>
          <p className="mt-2 max-w-md text-xs leading-relaxed text-slate-400">
            AI 除去 → アルファ bbox → 長辺 85% → #FFFFFF 合成
            <br />
            最大 {MAX_FILES} ファイル・合計 {formatBytes(MAX_TOTAL_BYTES)} まで
            {items.length > 0 && (
              <span className="ml-1">
                （現在 {items.length} 件 / {formatBytes(totalBytes)}）
              </span>
            )}
          </p>
        </div>
      )}
    </div>
  )
}

function Spinner() {
  return (
    <div
      className="h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-blue-500"
      aria-hidden
    />
  )
}

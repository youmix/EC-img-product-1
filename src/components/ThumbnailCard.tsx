import type { MouseEvent } from 'react'
import type { ImageItem } from '../types/image'
import { truncateFilename } from '../utils/format'
import { fetchBlobFromUrl, triggerDownload } from '../utils/download'
import { useAppDispatch } from '../hooks/redux'
import { addToast, openModal, toggleSelect } from '../store/imageSlice'

interface Props {
  item: ImageItem
}

export function ThumbnailCard({ item }: Props) {
  const dispatch = useAppDispatch()

  const handleDownload = async (e: MouseEvent) => {
    e.stopPropagation()
    if (item.status !== 'success' || !item.processedUrl) return
    try {
      const blob = await fetchBlobFromUrl(item.processedUrl)
      const name =
        item.downloadName || `processed_${item.originalName}`
      triggerDownload(blob, name)
    } catch (err) {
      console.error(err)
      dispatch(
        addToast({ type: 'error', message: 'ダウンロードに失敗しました' }),
      )
    }
  }

  const statusLabel =
    item.status === 'success'
      ? '✅ 成功'
      : item.status === 'error'
        ? '❌ 失敗'
        : '⏳ 処理中'

  return (
    <div
      className={[
        'group relative overflow-hidden rounded-xl border bg-white shadow-sm transition',
        item.selected
          ? 'ring-2 ring-blue-500 border-blue-300'
          : 'border-slate-200',
        item.status === 'success' ? 'cursor-pointer hover:shadow-md' : '',
      ].join(' ')}
      onClick={() => {
        if (item.status === 'success') dispatch(openModal(item.id))
      }}
    >
      <div className="absolute top-2 left-2 z-10">
        <input
          type="checkbox"
          checked={item.selected}
          disabled={item.status !== 'success'}
          onClick={(e) => e.stopPropagation()}
          onChange={() => dispatch(toggleSelect(item.id))}
          className="h-4 w-4 cursor-pointer rounded border-slate-300 text-blue-600 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
          aria-label={`${item.originalName} を選択`}
        />
      </div>

      {item.status === 'success' && (
        <button
          type="button"
          onClick={handleDownload}
          className="absolute right-2 bottom-[4.25rem] z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-slate-700 shadow hover:bg-blue-600 hover:text-white"
          aria-label="ダウンロード"
          title="ダウンロード"
        >
          ↓
        </button>
      )}

      <div className="relative aspect-square w-full bg-slate-100">
        {item.status === 'processing' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-blue-500" />
            <span className="text-[10px] text-slate-500">AI 切り抜き中</span>
          </div>
        )}
        {item.status === 'error' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 p-3 text-center">
            <span className="text-2xl">❌</span>
            <span className="text-xs text-red-600">
              {item.errorMessage || 'エラー'}
            </span>
          </div>
        )}
        {item.status === 'success' && item.thumbnailUrl && (
          <img
            src={item.thumbnailUrl}
            alt={item.originalName}
            className="h-full w-full object-cover"
            width={250}
            height={250}
            loading="lazy"
          />
        )}
      </div>

      <div className="space-y-0.5 border-t border-slate-100 px-2.5 py-2">
        <p
          className="truncate text-xs font-medium text-slate-800"
          title={item.downloadName || item.originalName}
        >
          {truncateFilename(item.originalName)}
        </p>
        <p className="text-[11px] text-slate-500">{statusLabel}</p>
      </div>
    </div>
  )
}

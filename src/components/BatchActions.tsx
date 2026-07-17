import { useAppDispatch, useAppSelector } from '../hooks/redux'
import { clearAll, deselectAll, selectAll } from '../store/imageSlice'
import { useZipDownload } from '../hooks/useZipDownload'

export function BatchActions() {
  const dispatch = useAppDispatch()
  const items = useAppSelector((s) => s.images.items)
  const { downloadZip, zipProgress } = useZipDownload()

  if (items.length === 0) return null

  const successCount = items.filter((i) => i.status === 'success').length
  const selectedCount = items.filter((i) => i.selected).length

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-slate-600">
          成功 {successCount} / 全 {items.length} 件
          {selectedCount > 0 && (
            <span className="ml-2 font-medium text-blue-600">
              （{selectedCount} 件選択中）
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => dispatch(selectAll())}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            全選択
          </button>
          <button
            type="button"
            onClick={() => dispatch(deselectAll())}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            全解除
          </button>
          <button
            type="button"
            onClick={() => void downloadZip()}
            disabled={selectedCount === 0 || zipProgress.active}
            className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            ZIPダウンロード
          </button>
          <button
            type="button"
            onClick={() => dispatch(clearAll())}
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-100"
          >
            すべてクリア
          </button>
        </div>
      </div>

      {zipProgress.active && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>{zipProgress.label || '圧縮中...'}</span>
            <span>{zipProgress.percent}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-blue-500 transition-all duration-200"
              style={{ width: `${zipProgress.percent}%` }}
            />
          </div>
        </div>
      )}
    </div>
  )
}

import { useEffect, useMemo, useState, type MouseEvent } from 'react'
import { useAppDispatch, useAppSelector } from '../hooks/redux'
import { addToast, closeModal } from '../store/imageSlice'
import { fetchBlobFromUrl, triggerDownload } from '../utils/download'

type ViewMode = 'fit' | 'actual'

export function ImageModal() {
  const dispatch = useAppDispatch()
  const modalImageId = useAppSelector((s) => s.images.modalImageId)
  const item = useAppSelector((s) =>
    s.images.items.find((i) => i.id === modalImageId),
  )
  const [viewMode, setViewMode] = useState<ViewMode>('fit')
  const [imgNatural, setImgNatural] = useState<{ w: number; h: number } | null>(
    null,
  )

  useEffect(() => {
    if (!modalImageId) return
    setViewMode('fit')
    setImgNatural(null)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dispatch(closeModal())
      if (e.key === '1') setViewMode('actual')
      if (e.key === '0') setViewMode('fit')
    }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [modalImageId, dispatch])

  const metaLine = useMemo(() => {
    if (!item?.meta) return ''
    const m = item.meta
    const parts: string[] = []
    if (m.canvasSize) {
      parts.push(`${m.canvasSize}×${m.canvasSize}`)
    }
    if (m.objectWidth && m.objectHeight) {
      parts.push(`商品 ${m.objectWidth}×${m.objectHeight}`)
    }
    if (m.objectFillRatio != null) {
      parts.push(`占有 ${Math.round(m.objectFillRatio * 100)}%`)
    }
    if (m.background) parts.push(`BG ${m.background}`)
    if (m.alphaCropped) parts.push('α-bbox')
    if (m.edgeCleaned) parts.push('輪郭補正')
    if (m.bgRemoved) parts.push(`除去:${m.bgProviderId ?? 'ai'}`)
    return parts.join(' · ')
  }, [item?.meta])

  if (!modalImageId || !item) return null

  const handleBackdrop = (e: MouseEvent) => {
    if (e.target === e.currentTarget) dispatch(closeModal())
  }

  const handleDownload = async () => {
    if (!item.processedUrl) return
    try {
      const blob = await fetchBlobFromUrl(item.processedUrl)
      triggerDownload(
        blob,
        item.downloadName || `processed_${item.originalName}`,
      )
    } catch (err) {
      console.error(err)
      dispatch(
        addToast({ type: 'error', message: 'ダウンロードに失敗しました' }),
      )
    }
  }

  const canvasSize = item.meta?.canvasSize ?? imgNatural?.w ?? 2000

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2 sm:p-4"
      onClick={handleBackdrop}
      role="dialog"
      aria-modal="true"
      aria-label="画像プレビュー"
    >
      <div className="flex h-[96vh] w-[96vw] max-w-[1600px] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
          <div className="min-w-0 flex-1">
            <h2
              className="truncate text-sm font-semibold text-slate-800"
              title={item.downloadName || item.originalName}
            >
              {item.downloadName || item.originalName}
            </h2>
            <p className="mt-0.5 truncate text-xs text-slate-500">
              元: {item.originalName}
              {metaLine ? ` · ${metaLine}` : ''}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('fit')}
              className={[
                'rounded-md px-2.5 py-1 text-xs font-medium',
                viewMode === 'fit'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-600 hover:bg-slate-50',
              ].join(' ')}
              title="画面に合わせる (0)"
            >
              フィット
            </button>
            <button
              type="button"
              onClick={() => setViewMode('actual')}
              className={[
                'rounded-md px-2.5 py-1 text-xs font-medium',
                viewMode === 'actual'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-600 hover:bg-slate-50',
              ].join(' ')}
              title="原寸表示 (1)"
            >
              原寸 1:1
            </button>
          </div>

          <button
            type="button"
            onClick={() => dispatch(closeModal())}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="閉じる"
          >
            ✕
          </button>
        </div>

        {/* Image stage — white field for BG quality check + scroll for 1:1 */}
        <div className="relative min-h-0 flex-1 overflow-auto bg-[linear-gradient(45deg,#e2e8f0_25%,transparent_25%),linear-gradient(-45deg,#e2e8f0_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#e2e8f0_75%),linear-gradient(-45deg,transparent_75%,#e2e8f0_75%)] bg-[length:16px_16px] bg-[position:0_0,0_8px,8px_-8px,-8px_0] p-4">
          <div
            className={[
              'mx-auto flex items-center justify-center',
              viewMode === 'fit' ? 'h-full min-h-0' : '',
            ].join(' ')}
          >
            {item.processedUrl ? (
              <div
                className="bg-white shadow-md ring-1 ring-slate-200/80"
                style={
                  viewMode === 'actual'
                    ? {
                        width: canvasSize,
                        height: canvasSize,
                        flexShrink: 0,
                      }
                    : {
                        maxWidth: '100%',
                        maxHeight: '100%',
                      }
                }
              >
                <img
                  src={item.processedUrl}
                  alt={item.originalName}
                  width={canvasSize}
                  height={canvasSize}
                  onLoad={(e) => {
                    const el = e.currentTarget
                    setImgNatural({
                      w: el.naturalWidth,
                      h: el.naturalHeight,
                    })
                  }}
                  className={
                    viewMode === 'fit'
                      ? 'max-h-[calc(96vh-9rem)] max-w-full object-contain'
                      : 'h-full w-full max-w-none object-none'
                  }
                  style={
                    viewMode === 'actual'
                      ? {
                          width: canvasSize,
                          height: canvasSize,
                          imageRendering: 'auto',
                        }
                      : undefined
                  }
                />
              </div>
            ) : (
              <p className="text-sm text-slate-500">画像を表示できません</p>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-3">
          <p className="text-[11px] text-slate-400">
            {viewMode === 'actual'
              ? `原寸 ${canvasSize}×${canvasSize}px · 輪郭・白フチ・占有率を確認 · キー 0=フィット / 1=原寸`
              : 'フィット · 「原寸 1:1」で輪郭・純白背景・85%占有を品質確認'}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleDownload()}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              ダウンロード
            </button>
            <button
              type="button"
              onClick={() => dispatch(closeModal())}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              閉じる
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

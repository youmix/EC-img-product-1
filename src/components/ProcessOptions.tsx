import { useAppDispatch, useAppSelector } from '../hooks/redux'
import { setCanvasSize, setOutputFormat } from '../store/imageSlice'
import type { OutputFormat } from '../types/image'

export function ProcessOptions() {
  const dispatch = useAppDispatch()
  const outputFormat = useAppSelector((s) => s.images.outputFormat)
  const canvasSize = useAppSelector((s) => s.images.canvasSize)
  const isProcessing = useAppSelector((s) => s.images.isProcessingBatch)

  return (
    <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-sm">
      <div className="flex items-center gap-2">
        <span className="font-medium text-slate-700">出力形式</span>
        <div className="flex rounded-lg border border-slate-200 p-0.5">
          {(['jpeg', 'png'] as OutputFormat[]).map((fmt) => (
            <button
              key={fmt}
              type="button"
              disabled={isProcessing}
              onClick={() => dispatch(setOutputFormat(fmt))}
              className={[
                'rounded-md px-3 py-1 text-xs font-medium transition',
                outputFormat === fmt
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:bg-slate-50',
                isProcessing ? 'opacity-50' : '',
              ].join(' ')}
            >
              {fmt === 'jpeg' ? 'JPEG' : 'PNG'}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <label htmlFor="canvas-size" className="font-medium text-slate-700">
          キャンバス
        </label>
        <select
          id="canvas-size"
          disabled={isProcessing}
          value={canvasSize}
          onChange={(e) => dispatch(setCanvasSize(Number(e.target.value)))}
          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 disabled:opacity-50"
        >
          <option value={1500}>1500 × 1500</option>
          <option value={2000}>2000 × 2000（推奨）</option>
          <option value={3000}>3000 × 3000</option>
        </select>
      </div>

      <p className="text-xs text-slate-400">
        AI除去 → 輪郭整理 → 長辺85% → #FFFFFF合成 · PNG比較可
      </p>
    </div>
  )
}

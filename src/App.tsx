import { BatchActions } from './components/BatchActions'
import { DropZone } from './components/DropZone'
import { ImageModal } from './components/ImageModal'
import { ImageNotice } from './components/ImageNotice'
import { ProcessOptions } from './components/ProcessOptions'
import { ThumbnailGrid } from './components/ThumbnailGrid'
import { ToastContainer } from './components/ToastContainer'

function App() {
  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
              Amazon 商品画像 自動補正ツール
            </h1>
            <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
              AI 背景除去 + アルファ bbox で 85% 配置 · 純白合成 · 一覧 / DL / ZIP
            </p>
          </div>
          <span className="hidden rounded-full bg-violet-50 px-3 py-1 text-xs font-medium text-violet-800 sm:inline">
            imgly + sharp · v3.4
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        <ImageNotice />
        <ProcessOptions />
        <DropZone />
        <BatchActions />
        <ThumbnailGrid />

        <footer className="rounded-xl border border-slate-100 bg-white/80 px-4 py-3 text-xs leading-relaxed text-slate-500">
          <strong className="font-medium text-slate-700">処理:</strong>{' '}
          背景除去（imgly）→ アルファ bbox extract → 長辺 85% resize → #FFFFFF 合成。
          アップスケールは Lanczos3 補間です。開発時は{' '}
          <code className="rounded bg-slate-100 px-1">SAVE_INTERMEDIATES=1</code>{' '}
          で中間 PNG を保存できます。
        </footer>
      </main>

      <ImageModal />
      <ToastContainer />
    </div>
  )
}

export default App

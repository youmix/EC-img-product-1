import { useAppSelector } from '../hooks/redux'
import { ThumbnailCard } from './ThumbnailCard'

export function ThumbnailGrid() {
  const items = useAppSelector((s) => s.images.items)

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 bg-white/60 px-6 py-12 text-center text-sm text-slate-400">
        補正済みの商品画像がここに表示されます
      </div>
    )
  }

  return (
    <div
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6"
      role="list"
      aria-label="処理済み画像一覧"
    >
      {items.map((item) => (
        <div key={item.id} role="listitem">
          <ThumbnailCard item={item} />
        </div>
      ))}
    </div>
  )
}

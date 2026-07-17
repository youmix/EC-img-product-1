/**
 * 入力画像に関する注意（スクリーンショット・白い商品など）
 */
export function ImageNotice() {
  return (
    <div
      className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950"
      role="note"
    >
      <p className="font-semibold text-amber-900">アップロード時の注意</p>
      <ul className="mt-1.5 list-inside list-disc space-y-1 text-xs leading-relaxed text-amber-900/90 sm:text-sm">
        <li>
          スクリーンショットではなく、可能なら
          <strong className="font-semibold"> 元の商品画像 </strong>
          を使用してください
        </li>
        <li>
          UI 要素や余白が含まれると背景除去精度が低下します
        </li>
        <li>
          白い商品や細いパーツでは完全自動に限界があります
        </li>
      </ul>
    </div>
  )
}

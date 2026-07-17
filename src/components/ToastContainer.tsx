import { useEffect } from 'react'
import { useAppDispatch, useAppSelector } from '../hooks/redux'
import { removeToast } from '../store/imageSlice'

const AUTO_DISMISS_MS = 4500

export function ToastContainer() {
  const toasts = useAppSelector((s) => s.images.toasts)
  const dispatch = useAppDispatch()

  useEffect(() => {
    if (toasts.length === 0) return
    const timers = toasts.map((toast) =>
      window.setTimeout(() => {
        dispatch(removeToast(toast.id))
      }, AUTO_DISMISS_MS),
    )
    return () => timers.forEach(clearTimeout)
  }, [toasts, dispatch])

  if (toasts.length === 0) return null

  return (
    <div
      className="fixed top-4 right-4 z-[100] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
      role="region"
      aria-label="通知"
    >
      {toasts.map((toast) => {
        const colors =
          toast.type === 'error'
            ? 'border-red-200 bg-red-50 text-red-800'
            : toast.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-slate-200 bg-white text-slate-800'

        return (
          <div
            key={toast.id}
            className={`flex items-start gap-3 rounded-lg border px-4 py-3 shadow-lg ${colors}`}
            role="alert"
          >
            <span className="mt-0.5 shrink-0 text-sm">
              {toast.type === 'error' ? '⚠️' : toast.type === 'success' ? '✅' : 'ℹ️'}
            </span>
            <p className="flex-1 text-sm leading-snug">{toast.message}</p>
            <button
              type="button"
              className="shrink-0 rounded p-0.5 text-current/60 hover:bg-black/5 hover:text-current"
              onClick={() => dispatch(removeToast(toast.id))}
              aria-label="閉じる"
            >
              ×
            </button>
          </div>
        )
      })}
    </div>
  )
}

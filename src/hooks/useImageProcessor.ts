import { useCallback } from 'react'
import { useAppDispatch, useAppSelector } from './redux'
import { addImages, addToast, updateImageStatus } from '../store/imageSlice'
import { validateIncomingFiles } from '../utils/fileValidation'
import { base64ToObjectUrl, processImagesApi } from '../utils/api'

export function useImageProcessor() {
  const dispatch = useAppDispatch()
  const items = useAppSelector((s) => s.images.items)
  const outputFormat = useAppSelector((s) => s.images.outputFormat)
  const canvasSize = useAppSelector((s) => s.images.canvasSize)

  const processFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const currentCount = items.length
      const currentTotalBytes = items.reduce((sum, i) => sum + i.size, 0)
      const { accepted, errors } = validateIncomingFiles(
        fileList,
        currentCount,
        currentTotalBytes,
      )

      for (const msg of errors) {
        dispatch(addToast({ type: 'error', message: msg }))
      }

      if (accepted.length === 0) return

      const newItems = accepted.map((file) => {
        const id = crypto.randomUUID()
        return {
          id,
          originalName: file.name,
          mimeType: file.type || 'application/octet-stream',
          size: file.size,
          sourcePreviewUrl: URL.createObjectURL(file),
        }
      })

      dispatch(addImages(newItems))

      try {
        const response = await processImagesApi(
          accepted,
          newItems.map((i) => i.id),
          { format: outputFormat, canvasSize },
        )

        for (const result of response.results) {
          const id =
            result.clientId ??
            newItems.find((n) => n.originalName === result.originalName)?.id

          if (!id) continue

          if (result.success) {
            const url = base64ToObjectUrl(result.data, result.mimeType)
            dispatch(
              updateImageStatus({
                id,
                status: 'success',
                thumbnailUrl: url,
                processedUrl: url,
                downloadName: result.outputName,
                mimeType: result.mimeType,
                size: result.size,
                meta: result.meta,
              }),
            )
          } else {
            dispatch(
              updateImageStatus({
                id,
                status: 'error',
                errorMessage: result.error,
              }),
            )
          }
        }

        const { succeeded, failed } = response.summary
        if (failed > 0 && succeeded > 0) {
          dispatch(
            addToast({
              type: 'info',
              message: `${succeeded} 件成功、${failed} 件失敗しました`,
            }),
          )
        } else if (failed > 0 && succeeded === 0) {
          dispatch(
            addToast({
              type: 'error',
              message: 'すべての画像処理に失敗しました',
            }),
          )
        } else if (succeeded > 0) {
          dispatch(
            addToast({
              type: 'success',
              message: `${succeeded} 件を AI 背景除去 + Amazon 向けに補正しました`,
            }),
          )
        }
      } catch (err) {
        console.error('[processFiles]', err)
        const message =
          err instanceof Error ? err.message : 'サーバー処理に失敗しました'
        dispatch(addToast({ type: 'error', message }))

        // 全件をエラーに
        for (const item of newItems) {
          dispatch(
            updateImageStatus({
              id: item.id,
              status: 'error',
              errorMessage: message,
            }),
          )
        }
      }
    },
    [dispatch, items, outputFormat, canvasSize],
  )

  return { processFiles }
}

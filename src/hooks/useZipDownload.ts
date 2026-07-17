import { useCallback } from 'react'
import JSZip from 'jszip'
import { useAppDispatch, useAppSelector } from './redux'
import { addToast, setZipProgress } from '../store/imageSlice'
import { buildZipFilename } from '../utils/format'
import { fetchBlobFromUrl, triggerDownload } from '../utils/download'

export function useZipDownload() {
  const dispatch = useAppDispatch()
  const items = useAppSelector((s) => s.images.items)
  const zipProgress = useAppSelector((s) => s.images.zipProgress)

  const downloadZip = useCallback(async () => {
    const selected = items.filter((i) => i.selected && i.status === 'success')
    if (selected.length === 0) {
      dispatch(
        addToast({
          type: 'error',
          message: 'ZIPに含める画像を選択してください',
        }),
      )
      return
    }

    dispatch(
      setZipProgress({
        active: true,
        percent: 0,
        label: '圧縮中...',
      }),
    )

    try {
      const zip = new JSZip()
      const stamp = new Date()
      const usedNames = new Map<string, number>()

      for (let i = 0; i < selected.length; i++) {
        const item = selected[i]
        const url = item.processedUrl
        if (!url) {
          throw new Error(`処理済み画像がありません: ${item.originalName}`)
        }

        const blob = await fetchBlobFromUrl(url)
        let filename =
          item.downloadName ||
          `${stamp.toISOString().replace(/[-:T.Z]/g, '').slice(0, 15)}_${item.originalName}`

        const count = usedNames.get(filename) ?? 0
        usedNames.set(filename, count + 1)
        if (count > 0) {
          const dot = filename.lastIndexOf('.')
          filename =
            dot > 0
              ? `${filename.slice(0, dot)}_${count}${filename.slice(dot)}`
              : `${filename}_${count}`
        }

        zip.file(filename, blob)

        const percent = Math.round(((i + 1) / selected.length) * 90)
        dispatch(
          setZipProgress({
            active: true,
            percent,
            label: `圧縮中... (${i + 1}/${selected.length})`,
          }),
        )
      }

      dispatch(
        setZipProgress({
          active: true,
          percent: 95,
          label: 'ZIP生成中...',
        }),
      )

      const zipBlob = await zip.generateAsync(
        {
          type: 'blob',
          compression: 'DEFLATE',
          compressionOptions: { level: 6 },
        },
        (meta) => {
          const percent = 90 + Math.round((meta.percent / 100) * 10)
          dispatch(
            setZipProgress({
              active: true,
              percent: Math.min(percent, 99),
              label: '圧縮中...',
            }),
          )
        },
      )

      triggerDownload(zipBlob, buildZipFilename(stamp))

      dispatch(
        setZipProgress({
          active: false,
          percent: 100,
          label: '',
        }),
      )
      dispatch(
        addToast({
          type: 'success',
          message: `${selected.length}件の画像をZIPでダウンロードしました`,
        }),
      )
    } catch (err) {
      console.error('[ZIP download failed]', err)
      dispatch(
        setZipProgress({
          active: false,
          percent: 0,
          label: '',
        }),
      )
      dispatch(
        addToast({
          type: 'error',
          message:
            err instanceof Error
              ? `ZIP圧縮に失敗しました: ${err.message}`
              : 'ZIP圧縮に失敗しました',
        }),
      )
    }
  }, [dispatch, items])

  return { downloadZip, zipProgress }
}

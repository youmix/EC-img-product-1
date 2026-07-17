import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type {
  ExifData,
  ImageItem,
  ImageMeta,
  ImageStatus,
  OutputFormat,
  ToastMessage,
} from '../types/image'
import { DEFAULT_CANVAS_SIZE, DEFAULT_OUTPUT_FORMAT } from '../types/image'

export interface ZipProgress {
  active: boolean
  percent: number
  label: string
}

interface ImageState {
  items: ImageItem[]
  toasts: ToastMessage[]
  modalImageId: string | null
  zipProgress: ZipProgress
  isProcessingBatch: boolean
  outputFormat: OutputFormat
  canvasSize: number
}

const initialState: ImageState = {
  items: [],
  toasts: [],
  modalImageId: null,
  zipProgress: { active: false, percent: 0, label: '' },
  isProcessingBatch: false,
  outputFormat: DEFAULT_OUTPUT_FORMAT,
  canvasSize: DEFAULT_CANVAS_SIZE,
}

let toastSeq = 0

function revokeUrls(img: ImageItem) {
  if (img.thumbnailUrl) URL.revokeObjectURL(img.thumbnailUrl)
  if (img.processedUrl && img.processedUrl !== img.thumbnailUrl) {
    URL.revokeObjectURL(img.processedUrl)
  }
  if (img.sourcePreviewUrl) URL.revokeObjectURL(img.sourcePreviewUrl)
}

const imageSlice = createSlice({
  name: 'images',
  initialState,
  reducers: {
    setOutputFormat(state, action: PayloadAction<OutputFormat>) {
      state.outputFormat = action.payload
    },

    setCanvasSize(state, action: PayloadAction<number>) {
      state.canvasSize = action.payload
    },

    addImages(
      state,
      action: PayloadAction<
        Omit<
          ImageItem,
          | 'status'
          | 'selected'
          | 'exif'
          | 'thumbnailUrl'
          | 'processedUrl'
          | 'downloadName'
        >[]
      >,
    ) {
      for (const item of action.payload) {
        state.items.push({
          ...item,
          status: 'processing',
          selected: false,
          exif: null,
        })
      }
      if (action.payload.length > 0) {
        state.isProcessingBatch = true
      }
    },

    updateImageStatus(
      state,
      action: PayloadAction<{
        id: string
        status: ImageStatus
        thumbnailUrl?: string
        processedUrl?: string
        downloadName?: string
        mimeType?: string
        size?: number
        errorMessage?: string
        exif?: ExifData | null
        meta?: ImageMeta
      }>,
    ) {
      const img = state.items.find((i) => i.id === action.payload.id)
      if (!img) return
      img.status = action.payload.status
      if (action.payload.thumbnailUrl !== undefined) {
        img.thumbnailUrl = action.payload.thumbnailUrl
      }
      if (action.payload.processedUrl !== undefined) {
        img.processedUrl = action.payload.processedUrl
      }
      if (action.payload.downloadName !== undefined) {
        img.downloadName = action.payload.downloadName
      }
      if (action.payload.mimeType !== undefined) {
        img.mimeType = action.payload.mimeType
      }
      if (action.payload.size !== undefined) {
        img.size = action.payload.size
      }
      if (action.payload.errorMessage !== undefined) {
        img.errorMessage = action.payload.errorMessage
      }
      if (action.payload.exif !== undefined) {
        img.exif = action.payload.exif
      }
      if (action.payload.meta !== undefined) {
        img.meta = action.payload.meta
      }

      state.isProcessingBatch = state.items.some((i) => i.status === 'processing')
    },

    toggleSelect(state, action: PayloadAction<string>) {
      const img = state.items.find((i) => i.id === action.payload)
      if (img && img.status === 'success') {
        img.selected = !img.selected
      }
    },

    selectAll(state) {
      for (const img of state.items) {
        if (img.status === 'success') img.selected = true
      }
    },

    deselectAll(state) {
      for (const img of state.items) {
        img.selected = false
      }
    },

    openModal(state, action: PayloadAction<string>) {
      state.modalImageId = action.payload
    },

    closeModal(state) {
      state.modalImageId = null
    },

    setZipProgress(state, action: PayloadAction<Partial<ZipProgress>>) {
      state.zipProgress = { ...state.zipProgress, ...action.payload }
    },

    addToast(
      state,
      action: PayloadAction<{ type: ToastMessage['type']; message: string }>,
    ) {
      toastSeq += 1
      state.toasts.push({
        id: `toast-${toastSeq}-${Date.now()}`,
        type: action.payload.type,
        message: action.payload.message,
      })
    },

    removeToast(state, action: PayloadAction<string>) {
      state.toasts = state.toasts.filter((t) => t.id !== action.payload)
    },

    removeImage(state, action: PayloadAction<string>) {
      const img = state.items.find((i) => i.id === action.payload)
      if (img) revokeUrls(img)
      state.items = state.items.filter((i) => i.id !== action.payload)
      if (state.modalImageId === action.payload) {
        state.modalImageId = null
      }
      state.isProcessingBatch = state.items.some((i) => i.status === 'processing')
    },

    clearAll(state) {
      for (const img of state.items) {
        revokeUrls(img)
      }
      state.items = []
      state.modalImageId = null
      state.isProcessingBatch = false
    },
  },
})

export const {
  setOutputFormat,
  setCanvasSize,
  addImages,
  updateImageStatus,
  toggleSelect,
  selectAll,
  deselectAll,
  openModal,
  closeModal,
  setZipProgress,
  addToast,
  removeToast,
  removeImage,
  clearAll,
} = imageSlice.actions

export default imageSlice.reducer

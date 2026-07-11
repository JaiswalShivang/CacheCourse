import { create } from 'zustand'
import api from '../lib/api'

const useDocStore = create((set, get) => ({
  documents: [],
  activeDoc: null,
  loadingList: false,
  loadingDoc: false,

  fetchDocuments: async () => {
    set({ loadingList: true })
    try {
      const { data } = await api.get('/documents')
      set({ documents: data })
    } finally {
      set({ loadingList: false })
    }
  },

  fetchDocument: async (id) => {
    set({ loadingDoc: true })
    try {
      const { data } = await api.get(`/documents/${id}`)
      set({ activeDoc: data })
      set((state) => ({
        documents: state.documents.map((d) => (d.id === id ? { ...d, status: data.status } : d)),
      }))
      return data
    } finally {
      set({ loadingDoc: false })
    }
  },

  uploadDocument: async (file, onProgress) => {
    const form = new FormData()
    form.append('file', file)
    const { data } = await api.post('/upload', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (e) => {
        if (onProgress && e.total) onProgress(Math.round((e.loaded / e.total) * 100))
      },
    })
    await get().fetchDocuments()
    return data
  },

  clearActiveDoc: () => set({ activeDoc: null }),
}))

export default useDocStore

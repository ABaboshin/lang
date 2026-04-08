import { create } from 'zustand'

const DEFAULT_SETTINGS = {
  selectedProvider: 'openai',
  openaiKey: '',
  openaiModel: 'gpt-4o',
  geminiKey: '',
  geminiModel: 'gemini-1.5-flash',
  githubToken: '',
  githubModel: 'gpt-4o'
}

const useAppStore = create((set, get) => ({
  // ── PDF state ──────────────────────────────────────────────────────────────
  pdfPath: null,
  pdfData: null,       // base64 string
  pdfNumPages: 0,
  currentPage: 1,
  pageTexts: {},       // { [pageNum]: string }

  // ── Selection ──────────────────────────────────────────────────────────────
  selectedText: '',

  // ── Chat history ───────────────────────────────────────────────────────────
  // Shape: { [filePath]: { [pageNum]: Message[] } }
  // Message: { role: 'user'|'assistant', content: string, timestamp: number, isError?: bool }
  chats: {},

  // ── Vocabulary ─────────────────────────────────────────────────────────────
  // Shape: { [filePath]: { [pageNum]: string[] } }
  vocabulary: {},

  // ── Settings ───────────────────────────────────────────────────────────────
  settings: { ...DEFAULT_SETTINGS },

  // ── UI ─────────────────────────────────────────────────────────────────────
  showSettings: false,
  isLoading: false,

  // ── Actions: PDF ───────────────────────────────────────────────────────────
  setPdfPath: (path) => set({ pdfPath: path, currentPage: 1, selectedText: '', pageTexts: {} }),
  setPdfData: (data) => set({ pdfData: data }),
  setPdfNumPages: (n) => set({ pdfNumPages: n }),
  setCurrentPage: (page) => set({ currentPage: page, selectedText: '' }),
  setSelectedText: (text) => set({ selectedText: text }),
  setPageText: (pageNum, text) =>
    set((s) => ({ pageTexts: { ...s.pageTexts, [pageNum]: text } })),

  // ── Actions: UI ────────────────────────────────────────────────────────────
  setShowSettings: (v) => set({ showSettings: v }),
  setIsLoading: (v) => set({ isLoading: v }),

  // ── Actions: Chat ──────────────────────────────────────────────────────────
  getCurrentMessages: () => {
    const { chats, pdfPath, currentPage } = get()
    if (!pdfPath) return []
    return chats[pdfPath]?.[currentPage] ?? []
  },

  addMessage: (message) => {
    const { pdfPath, currentPage } = get()
    if (!pdfPath) return
    set((s) => {
      const fileChats = s.chats[pdfPath] ?? {}
      const pageMessages = fileChats[currentPage] ?? []
      return {
        chats: {
          ...s.chats,
          [pdfPath]: { ...fileChats, [currentPage]: [...pageMessages, message] }
        }
      }
    })
    get().persistChatsAndVocab()
  },

  clearPageChat: () => {
    const { pdfPath, currentPage } = get()
    if (!pdfPath) return
    set((s) => {
      const fileChats = { ...(s.chats[pdfPath] ?? {}) }
      delete fileChats[currentPage]
      return { chats: { ...s.chats, [pdfPath]: fileChats } }
    })
    get().persistChatsAndVocab()
  },

  // ── Actions: Vocabulary ────────────────────────────────────────────────────
  addVocabulary: (words) => {
    const { pdfPath, currentPage } = get()
    if (!pdfPath || !words?.length) return
    set((s) => {
      const fileVocab = s.vocabulary[pdfPath] ?? {}
      const existing = new Set(fileVocab[currentPage] ?? [])
      const newWords = words.filter((w) => !existing.has(w))
      return {
        vocabulary: {
          ...s.vocabulary,
          [pdfPath]: { ...fileVocab, [currentPage]: [...(fileVocab[currentPage] ?? []), ...newWords] }
        }
      }
    })
    get().persistChatsAndVocab()
  },

  /** All vocabulary across all pages for the current file, with page reference. */
  getAllVocabulary: () => {
    const { vocabulary, pdfPath } = get()
    if (!pdfPath || !vocabulary[pdfPath]) return []
    return Object.entries(vocabulary[pdfPath])
      .sort(([a], [b]) => Number(a) - Number(b))
      .flatMap(([page, words]) => words.map((word) => ({ word, page: Number(page) })))
  },

  /** Flat list of all previously generated words for the current file (dedup context for /vocabulary). */
  getPreviousVocabulary: () => {
    const { vocabulary, pdfPath } = get()
    if (!pdfPath || !vocabulary[pdfPath]) return []
    return [...new Set(Object.values(vocabulary[pdfPath]).flat())]
  },

  // ── Actions: Settings ──────────────────────────────────────────────────────
  setSettings: (partial) => {
    set((s) => ({ settings: { ...s.settings, ...partial } }))
    get().persistSettings()
  },

  // ── Persistence ────────────────────────────────────────────────────────────
  persistChatsAndVocab: async () => {
    const { chats, vocabulary } = get()
    if (window.electronAPI) {
      await window.electronAPI.setStore('chats', chats)
      await window.electronAPI.setStore('vocabulary', vocabulary)
    }
  },

  persistSettings: async () => {
    const { settings } = get()
    if (window.electronAPI) {
      await window.electronAPI.setStore('settings', settings)
    }
  },

  loadFromStorage: async () => {
    if (!window.electronAPI) return
    const [chats, vocabulary, settings] = await Promise.all([
      window.electronAPI.getStore('chats'),
      window.electronAPI.getStore('vocabulary'),
      window.electronAPI.getStore('settings')
    ])
    set((s) => ({
      chats: chats ?? {},
      vocabulary: vocabulary ?? {},
      settings: { ...DEFAULT_SETTINGS, ...(settings ?? {}) }
    }))
  }
}))

export default useAppStore

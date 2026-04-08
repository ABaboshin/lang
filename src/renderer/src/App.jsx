import React, { useEffect, useRef, useState } from 'react'
import PDFViewer from './components/PDFViewer'
import ChatPanel from './components/ChatPanel'
import SettingsModal from './components/SettingsModal'
import useAppStore from './store/appStore'

export default function App() {
  const { showSettings, loadFromStorage } = useAppStore()

  // Resizable split pane (percentage of total width for left/PDF pane)
  const [pdfWidthPct, setPdfWidthPct] = useState(58)
  const isDragging = useRef(false)
  const appRef = useRef(null)

  useEffect(() => {
    loadFromStorage()
  }, [])

  const handleDividerMouseDown = (e) => {
    e.preventDefault()
    isDragging.current = true
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
  }

  useEffect(() => {
    const onMove = (e) => {
      if (!isDragging.current || !appRef.current) return
      const rect = appRef.current.getBoundingClientRect()
      const pct = ((e.clientX - rect.left) / rect.width) * 100
      setPdfWidthPct(Math.max(25, Math.min(75, pct)))
    }
    const onUp = () => {
      isDragging.current = false
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
  }, [])

  return (
    <div className="app">
      <header className="app-header">
        <span className="app-logo">📚 PDF AI Chat</span>
        <button className="btn btn-ghost" onClick={() => useAppStore.getState().setShowSettings(true)}>
          ⚙️ Settings
        </button>
      </header>

      <main className="app-main" ref={appRef}>
        <div className="pane pane-pdf" style={{ width: `${pdfWidthPct}%` }}>
          <PDFViewer />
        </div>

        <div
          className="pane-divider"
          onMouseDown={handleDividerMouseDown}
          title="Drag to resize"
        />

        <div className="pane pane-chat" style={{ width: `${100 - pdfWidthPct}%` }}>
          <ChatPanel />
        </div>
      </main>

      {showSettings && <SettingsModal />}
    </div>
  )
}

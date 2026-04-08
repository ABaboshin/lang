import React, { useState, useCallback, useRef } from 'react'
import { Document, Page, pdfjs } from 'react-pdf'
import 'react-pdf/dist/Page/AnnotationLayer.css'
import 'react-pdf/dist/Page/TextLayer.css'
import useAppStore from '../store/appStore'

// Vite resolves this to the real file path — works both in dev and built Electron
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString()

/** Convert a Windows/POSIX absolute path to a file:// URL */
function pathToFileUrl(p) {
  return 'file:///' + p.replace(/\\/g, '/')
}

export default function PDFViewer() {
  const {
    pdfPath, pdfNumPages, currentPage,
    setPdfPath, setPdfNumPages,
    setCurrentPage, setSelectedText, setPageText
  } = useAppStore()

  const [scale, setScale] = useState(1.2)
  const [inputPage, setInputPage] = useState('')
  const containerRef = useRef(null)

  // ── Open PDF ───────────────────────────────────────────────────────────────
  const handleOpenPdf = async () => {
    try {
      const filePath = await window.electronAPI.openPdfDialog()
      if (!filePath) return
      setPdfPath(filePath)
    } catch (err) {
      console.error('Error opening PDF:', err)
    }
  }

  // ── PDF events ─────────────────────────────────────────────────────────────
  const onDocumentLoadSuccess = ({ numPages }) => {
    setPdfNumPages(numPages)
  }

  const onGetTextSuccess = useCallback(
    ({ items }) => {
      const text = items.map((i) => i.str).join(' ')
      setPageText(currentPage, text)
    },
    [currentPage, setPageText]
  )

  // ── Text selection ─────────────────────────────────────────────────────────
  const handleMouseUp = useCallback(() => {
    const sel = window.getSelection()
    const text = sel?.toString().trim() ?? ''
    setSelectedText(text)
  }, [setSelectedText])

  // ── Navigation ─────────────────────────────────────────────────────────────
  const goTo = (page) => {
    const p = Math.max(1, Math.min(pdfNumPages, page))
    setCurrentPage(p)
    setInputPage('')
  }

  const handlePageInputKey = (e) => {
    if (e.key === 'Enter') {
      const n = parseInt(inputPage, 10)
      if (!isNaN(n)) goTo(n)
    }
  }

  // ── Zoom ───────────────────────────────────────────────────────────────────
  const zoomIn = () => setScale((s) => Math.min(3, +(s + 0.2).toFixed(1)))
  const zoomOut = () => setScale((s) => Math.max(0.4, +(s - 0.2).toFixed(1)))
  const zoomReset = () => setScale(1.2)

  const pdfFileName = pdfPath ? pdfPath.split(/[\\/]/).pop() : null
  const pdfUrl = pdfPath ? pathToFileUrl(pdfPath) : null

  return (
    <div className="pdf-viewer">
      {/* Toolbar */}
      <div className="pdf-toolbar">
        <button className="btn btn-primary" onClick={handleOpenPdf}>
          📂 Open PDF
        </button>

        {pdfPath && (
          <>
            <span className="pdf-filename" title={pdfPath}>{pdfFileName}</span>

            <div className="pdf-nav">
              <button className="btn btn-icon" onClick={() => goTo(1)} disabled={currentPage <= 1} title="First page">«</button>
              <button className="btn btn-icon" onClick={() => goTo(currentPage - 1)} disabled={currentPage <= 1} title="Previous page">‹</button>
              <input
                className="page-input"
                type="text"
                value={inputPage !== '' ? inputPage : currentPage}
                onChange={(e) => setInputPage(e.target.value)}
                onKeyDown={handlePageInputKey}
                onBlur={() => setInputPage('')}
                title="Type a page number and press Enter"
              />
              <span className="page-total">/ {pdfNumPages}</span>
              <button className="btn btn-icon" onClick={() => goTo(currentPage + 1)} disabled={currentPage >= pdfNumPages} title="Next page">›</button>
              <button className="btn btn-icon" onClick={() => goTo(pdfNumPages)} disabled={currentPage >= pdfNumPages} title="Last page">»</button>
            </div>

            <div className="pdf-zoom">
              <button className="btn btn-icon" onClick={zoomOut} title="Zoom out">−</button>
              <button className="btn btn-ghost" onClick={zoomReset} title="Reset zoom">
                {Math.round(scale * 100)}%
              </button>
              <button className="btn btn-icon" onClick={zoomIn} title="Zoom in">+</button>
            </div>
          </>
        )}
      </div>

      {/* PDF Canvas */}
      <div className="pdf-canvas-wrap" ref={containerRef} onMouseUp={handleMouseUp}>
        {!pdfUrl ? (
          <div className="pdf-empty">
            <div className="pdf-empty-icon">📄</div>
            <p>No PDF open</p>
            <button className="btn btn-primary btn-large" onClick={handleOpenPdf}>
              Open PDF File
            </button>
          </div>
        ) : (
          <Document
            file={pdfUrl}
            onLoadSuccess={onDocumentLoadSuccess}
            loading={<div className="pdf-loading">Loading PDF…</div>}
            error={<div className="pdf-error">Failed to load PDF.</div>}
          >
            <Page
              pageNumber={currentPage}
              scale={scale}
              onGetTextSuccess={onGetTextSuccess}
              renderTextLayer
              renderAnnotationLayer
            />
          </Document>
        )}
      </div>

      {/* Status bar */}
      <div className="pdf-statusbar">
        <span>Page {pdfPath ? currentPage : '–'} of {pdfPath ? pdfNumPages : '–'}</span>
        <span className="selection-hint">Select text to use it as chat context</span>
      </div>
    </div>
  )
}

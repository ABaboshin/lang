import React, { useState, useRef, useEffect, useCallback } from 'react'
import ChatMessage from './ChatMessage'
import useAppStore from '../store/appStore'
import { sendMessage } from '../services/aiService'

const COMMANDS = [
  { cmd: '/vocabulary',     desc: 'Generate vocabulary list for this page (skips already learned words)' },
  { cmd: '/vocabulary_all', desc: 'Show all vocabulary collected from this document' },
  { cmd: '/exercises',      desc: 'Generate language exercises for this page' }
]

/** Extract **word** entries from a vocabulary response */
function parseVocabularyWords(text) {
  const words = []
  for (const match of text.matchAll(/\*\*(.+?)\*\*/g)) {
    const w = match[1].trim()
    if (w) words.push(w)
  }
  return [...new Set(words)]
}

/** Truncate page text to keep prompts reasonable */
function truncate(text, max = 4000) {
  return text.length > max ? text.slice(0, max) + '…' : text
}

export default function ChatPanel() {
  const [input, setInput] = useState('')
  const [showCmdHints, setShowCmdHints] = useState(false)
  const messagesEndRef = useRef(null)
  const inputRef = useRef(null)

  const {
    pdfPath, currentPage, selectedText, pageTexts, settings,
    isLoading, setIsLoading,
    getCurrentMessages, addMessage, clearPageChat,
    addVocabulary, getAllVocabulary, getPreviousVocabulary,
    setShowSettings
  } = useAppStore()

  const messages = getCurrentMessages()

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isLoading])

  // ── Context helpers ────────────────────────────────────────────────────────
  const getContext = useCallback(() => {
    if (selectedText) return truncate(selectedText)
    return truncate(pageTexts[currentPage] ?? '')
  }, [selectedText, currentPage, pageTexts])

  const contextLabel = selectedText
    ? `✂️ Selected text (${selectedText.length} chars)`
    : pageTexts[currentPage]
    ? `📄 Page ${currentPage} text`
    : `⚠️ Page ${currentPage} — text not yet extracted`

  // ── System prompt builder ──────────────────────────────────────────────────
  const buildSystemPrompt = useCallback(
    (command = null) => {
      const ctx = getContext()
      const base = `You are an AI language learning assistant helping the user understand a document.
Current page: ${currentPage}
Context type: ${selectedText ? 'user-selected text' : 'full page text'}

--- CONTEXT ---
${ctx || '(No text available for this page yet)'}
--- END CONTEXT ---`

      if (command === '/vocabulary') {
        const prev = getPreviousVocabulary()
        return `${base}

Task: Generate a vocabulary list of new, interesting, or challenging words from the context above.
${prev.length ? `\nAlready encountered words — DO NOT repeat them: ${prev.join(', ')}` : ''}

Format your response exactly as:
## Vocabulary — Page ${currentPage}
- **word** (part of speech): definition and example sentence`
      }

      if (command === '/exercises') {
        return `${base}

Task: Generate language learning exercises based on the context.
Include:
1. **Comprehension questions** (3–5 questions about the text)
2. **Vocabulary in context** (2–3 fill-in-the-blank sentences)
3. **Discussion / reflection** (2 open-ended questions)

Format clearly with numbered sections.`
      }

      return base
    },
    [currentPage, selectedText, getContext, getPreviousVocabulary]
  )

  // ── Send logic ─────────────────────────────────────────────────────────────
  const handleSend = useCallback(async () => {
    const text = input.trim()
    if (!text || isLoading || !pdfPath) return

    const userMsg = { role: 'user', content: text, timestamp: Date.now() }
    addMessage(userMsg)
    setInput('')
    setShowCmdHints(false)

    // /vocabulary_all — no AI call needed
    if (text === '/vocabulary_all') {
      const all = getAllVocabulary()
      let reply
      if (!all.length) {
        reply = 'No vocabulary has been collected yet.\nUse `/vocabulary` on individual pages first.'
      } else {
        const byPage = {}
        for (const { word, page } of all) {
          ;(byPage[page] = byPage[page] ?? []).push(word)
        }
        reply = '## All Vocabulary\n\n' +
          Object.entries(byPage)
            .sort(([a], [b]) => Number(a) - Number(b))
            .map(([p, ws]) => `**Page ${p}:** ${ws.join(', ')}`)
            .join('\n\n')
      }
      addMessage({ role: 'assistant', content: reply, timestamp: Date.now() })
      return
    }

    setIsLoading(true)
    try {
      const isVocabulary = text === '/vocabulary'
      const isExercises  = text === '/exercises'
      const command = isVocabulary ? '/vocabulary' : isExercises ? '/exercises' : null

      const systemPrompt = buildSystemPrompt(command)

      // Build history excluding the just-added user message (it's the last item)
      const history = messages.map(({ role, content }) => ({ role, content }))

      // For slash commands replace the user message content with a cleaner instruction
      const lastUserContent = command
        ? (isVocabulary ? 'Generate vocabulary for this page.' : 'Generate exercises for this page.')
        : text

      const response = await sendMessage({
        settings,
        systemPrompt,
        messages: [...history, { role: 'user', content: lastUserContent }]
      })

      addMessage({ role: 'assistant', content: response, timestamp: Date.now() })

      if (isVocabulary) {
        const words = parseVocabularyWords(response)
        if (words.length) addVocabulary(words)
      }
    } catch (err) {
      addMessage({ role: 'assistant', content: `**Error:** ${err.message}`, isError: true, timestamp: Date.now() })
    } finally {
      setIsLoading(false)
    }
  }, [input, isLoading, pdfPath, messages, settings, buildSystemPrompt, addMessage, addVocabulary, getAllVocabulary, setIsLoading])

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
    if (e.key === 'Tab' && showCmdHints) {
      e.preventDefault()
      const match = COMMANDS.find((c) => c.cmd.startsWith(input))
      if (match) setInput(match.cmd + ' ')
    }
  }

  const handleInputChange = (e) => {
    const val = e.target.value
    setInput(val)
    setShowCmdHints(val.startsWith('/') && !val.includes(' '))
  }

  const insertCommand = (cmd) => {
    setInput(cmd)
    setShowCmdHints(false)
    inputRef.current?.focus()
  }

  const providerLabels = { openai: 'OpenAI', gemini: 'Gemini', github: 'GitHub Models' }

  const filteredCmds = COMMANDS.filter((c) => c.cmd.startsWith(input) && c.cmd !== input)

  return (
    <div className="chat-panel">
      {/* Header */}
      <div className="chat-header">
        <div className="chat-header-left">
          <span className="chat-page-badge">Page {pdfPath ? currentPage : '–'}</span>
          <span className="chat-context-label">{pdfPath ? contextLabel : 'Open a PDF to start'}</span>
        </div>
        <div className="chat-header-right">
          <span className="provider-badge">{providerLabels[settings.selectedProvider] ?? settings.selectedProvider}</span>
          <button className="btn btn-icon" onClick={() => setShowSettings(true)} title="Settings">⚙️</button>
          <button
            className="btn btn-icon btn-danger"
            onClick={clearPageChat}
            disabled={!messages.length}
            title="Clear chat for this page"
          >🗑️</button>
        </div>
      </div>

      {/* Messages */}
      <div className="chat-messages">
        {!pdfPath && (
          <div className="chat-empty">
            <p>Open a PDF file to start chatting with an AI about its contents.</p>
          </div>
        )}
        {pdfPath && messages.length === 0 && (
          <div className="chat-empty">
            <p>No messages for page {currentPage} yet.</p>
            <p className="chat-empty-hint">
              Try typing a question or use a command:<br />
              <code>/vocabulary</code> · <code>/exercises</code> · <code>/vocabulary_all</code>
            </p>
          </div>
        )}
        {messages.map((msg, i) => (
          <ChatMessage key={i} message={msg} />
        ))}
        {isLoading && (
          <div className="msg msg-assistant">
            <div className="msg-avatar">🤖</div>
            <div className="msg-body">
              <div className="typing-indicator">
                <span /><span /><span />
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Command hints autocomplete */}
      {showCmdHints && filteredCmds.length > 0 && (
        <div className="cmd-hints">
          {filteredCmds.map((c) => (
            <button key={c.cmd} className="cmd-hint-item" onClick={() => insertCommand(c.cmd)}>
              <span className="cmd-hint-cmd">{c.cmd}</span>
              <span className="cmd-hint-desc">{c.desc}</span>
            </button>
          ))}
        </div>
      )}

      {/* Input bar */}
      <div className="chat-input-bar">
        <textarea
          ref={inputRef}
          className="chat-input"
          value={input}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          placeholder={pdfPath ? 'Ask a question or type / for commands…' : 'Open a PDF first'}
          disabled={!pdfPath || isLoading}
          rows={2}
        />
        <button
          className="btn btn-primary btn-send"
          onClick={handleSend}
          disabled={!pdfPath || !input.trim() || isLoading}
          title="Send (Enter)"
        >
          ➤
        </button>
      </div>

      <div className="chat-input-hint">
        <kbd>Enter</kbd> to send · <kbd>Shift+Enter</kbd> for new line · <kbd>Tab</kbd> to complete command
      </div>
    </div>
  )
}

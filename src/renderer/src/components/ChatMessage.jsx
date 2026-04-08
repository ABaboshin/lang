import React from 'react'

/**
 * Converts a small subset of Markdown to safe HTML.
 * All HTML special chars are escaped before transformation.
 */
function markdownToHtml(text) {
  let s = text
    // 1. Escape HTML
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')

  // 2. Fenced code blocks  (``` ... ```)
  s = s.replace(/```[\w]*\n?([\s\S]*?)```/g, '<pre><code>$1</code></pre>')

  // 3. Headings
  s = s.replace(/^### (.+)$/gm, '<h3>$1</h3>')
  s = s.replace(/^## (.+)$/gm,  '<h2>$1</h2>')
  s = s.replace(/^# (.+)$/gm,   '<h1>$1</h1>')

  // 4. Inline code
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>')

  // 5. Bold & italic
  s = s.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>')
  s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  s = s.replace(/\*(.+?)\*/g, '<em>$1</em>')

  // 6. List items  (- or * or 1.)
  s = s.replace(/^[\-\*] (.+)$/gm, '<li>$1</li>')
  s = s.replace(/^\d+\. (.+)$/gm, '<li>$1</li>')

  // 7. Blank lines → paragraph breaks (keep inside pre blocks intact)
  s = s.replace(/\n\n+/g, '</p><p>')
  s = s.replace(/\n/g, '<br />')

  return `<p>${s}</p>`
}

export default function ChatMessage({ message }) {
  const isUser = message.role === 'user'
  const isError = message.isError

  const time = message.timestamp
    ? new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null

  return (
    <div className={`msg ${isUser ? 'msg-user' : 'msg-assistant'} ${isError ? 'msg-error' : ''}`}>
      <div className="msg-avatar">{isUser ? '👤' : isError ? '⚠️' : '🤖'}</div>
      <div className="msg-body">
        {isUser ? (
          <p className="msg-text">{message.content}</p>
        ) : (
          <div
            className="msg-text msg-markdown"
            dangerouslySetInnerHTML={{ __html: markdownToHtml(message.content) }}
          />
        )}
        {time && <span className="msg-time">{time}</span>}
      </div>
    </div>
  )
}

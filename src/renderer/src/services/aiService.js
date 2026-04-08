/**
 * AI service abstraction for OpenAI, Google Gemini, and GitHub Models.
 * All calls are made directly from the renderer via fetch (no Node.js needed).
 */

/**
 * @param {object} opts
 * @param {object} opts.settings       - app settings from the store
 * @param {string} opts.systemPrompt   - system-level context prompt
 * @param {Array}  opts.messages       - [{role, content}] conversation history
 * @returns {Promise<string>}          - assistant reply text
 */
export async function sendMessage({ settings, systemPrompt, messages }) {
  const { selectedProvider, openaiKey, geminiKey, githubToken, openaiModel, geminiModel, githubModel } =
    settings

  switch (selectedProvider) {
    case 'openai':
      return chatOpenAI(openaiKey, openaiModel || 'gpt-4o', systemPrompt, messages)
    case 'gemini':
      return chatGemini(geminiKey, geminiModel || 'gemini-1.5-flash', systemPrompt, messages)
    case 'github':
      return chatGitHub(githubToken, githubModel || 'gpt-4o', systemPrompt, messages)
    default:
      throw new Error(`Unknown provider: "${selectedProvider}". Please configure a provider in Settings.`)
  }
}

// ── OpenAI ───────────────────────────────────────────────────────────────────

async function chatOpenAI(apiKey, model, systemPrompt, messages) {
  if (!apiKey) throw new Error('OpenAI API key is not set. Open ⚙️ Settings to add it.')

  const allMessages = [
    ...(systemPrompt ? [{ role: 'system', content: systemPrompt }] : []),
    ...messages
  ]

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({ model, messages: allMessages, max_tokens: 2048, temperature: 0.7 })
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(`OpenAI: ${err.error?.message || res.statusText}`)
  }

  const data = await res.json()
  return data.choices[0].message.content
}

// ── Google Gemini ─────────────────────────────────────────────────────────────

async function chatGemini(apiKey, model, systemPrompt, messages) {
  if (!apiKey) throw new Error('Gemini API key is not set. Open ⚙️ Settings to add it.')

  // Build contents array — Gemini requires strictly alternating user/model roles
  const contents = []
  let prevRole = null

  for (const msg of messages) {
    if (msg.role === 'system') continue
    const role = msg.role === 'assistant' ? 'model' : 'user'
    if (role === prevRole) {
      // Merge consecutive same-role messages
      contents[contents.length - 1].parts[0].text += '\n' + msg.content
    } else {
      contents.push({ role, parts: [{ text: msg.content }] })
      prevRole = role
    }
  }

  // Gemini requires first turn to be 'user'
  if (contents.length === 0 || contents[0].role !== 'user') {
    contents.unshift({ role: 'user', parts: [{ text: '.' }] })
  }

  const body = {
    contents,
    generationConfig: { maxOutputTokens: 2048, temperature: 0.7 },
    ...(systemPrompt ? { systemInstruction: { parts: [{ text: systemPrompt }] } } : {})
  }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
  )

  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(`Gemini: ${err.error?.message || res.statusText}`)
  }

  const data = await res.json()
  if (!data.candidates?.length) throw new Error('Gemini returned no candidates. Content may have been blocked.')
  return data.candidates[0].content.parts[0].text
}

// ── GitHub Models (OpenAI-compatible endpoint) ────────────────────────────────

async function chatGitHub(token, model, systemPrompt, messages) {
  if (!token) throw new Error('GitHub token is not set. Open ⚙️ Settings to add it.')

  const allMessages = [
    ...(systemPrompt ? [{ role: 'system', content: systemPrompt }] : []),
    ...messages
  ]

  const res = await fetch('https://models.inference.ai.azure.com/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({ model, messages: allMessages, max_tokens: 2048, temperature: 0.7 })
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(`GitHub Models: ${err.error?.message || res.statusText}`)
  }

  const data = await res.json()
  return data.choices[0].message.content
}

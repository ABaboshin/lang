import React, { useState } from 'react'
import useAppStore from '../store/appStore'

const PROVIDERS = [
  { id: 'openai',  label: 'OpenAI (ChatGPT)' },
  { id: 'gemini',  label: 'Google Gemini' },
  { id: 'github',  label: 'GitHub Models (Copilot)' }
]

const MODELS = {
  openai:  ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo', 'gpt-3.5-turbo'],
  gemini:  ['gemini-1.5-flash', 'gemini-1.5-pro', 'gemini-2.0-flash'],
  github:  ['gpt-4o', 'gpt-4o-mini', 'Meta-Llama-3.1-70B-Instruct', 'Mistral-large']
}

export default function SettingsModal() {
  const { settings, setSettings, setShowSettings } = useAppStore()
  const [local, setLocal] = useState({ ...settings })
  const [showKeys, setShowKeys] = useState({})

  const update = (key, value) => setLocal((s) => ({ ...s, [key]: value }))

  const save = () => {
    setSettings(local)
    setShowSettings(false)
  }

  const toggleShow = (field) => setShowKeys((s) => ({ ...s, [field]: !s[field] }))

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setShowSettings(false)}>
      <div className="modal">
        <div className="modal-header">
          <h2>⚙️ Settings</h2>
          <button className="btn btn-icon" onClick={() => setShowSettings(false)}>✕</button>
        </div>

        <div className="modal-body">
          {/* Provider */}
          <section className="settings-section">
            <h3>AI Provider</h3>
            <div className="provider-tabs">
              {PROVIDERS.map((p) => (
                <button
                  key={p.id}
                  className={`provider-tab ${local.selectedProvider === p.id ? 'active' : ''}`}
                  onClick={() => update('selectedProvider', p.id)}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </section>

          {/* OpenAI */}
          {local.selectedProvider === 'openai' && (
            <section className="settings-section">
              <h3>OpenAI Configuration</h3>
              <label className="settings-label">
                API Key
                <div className="key-input-wrap">
                  <input
                    type={showKeys.openaiKey ? 'text' : 'password'}
                    className="settings-input"
                    value={local.openaiKey}
                    onChange={(e) => update('openaiKey', e.target.value)}
                    placeholder="sk-..."
                    autoComplete="off"
                  />
                  <button className="btn btn-icon" onClick={() => toggleShow('openaiKey')}>
                    {showKeys.openaiKey ? '🙈' : '👁️'}
                  </button>
                </div>
                <a href="https://platform.openai.com/api-keys" target="_blank" rel="noreferrer" className="settings-link">
                  Get API key ↗
                </a>
              </label>
              <label className="settings-label">
                Model
                <select className="settings-select" value={local.openaiModel} onChange={(e) => update('openaiModel', e.target.value)}>
                  {MODELS.openai.map((m) => <option key={m}>{m}</option>)}
                </select>
              </label>
            </section>
          )}

          {/* Gemini */}
          {local.selectedProvider === 'gemini' && (
            <section className="settings-section">
              <h3>Google Gemini Configuration</h3>
              <label className="settings-label">
                API Key
                <div className="key-input-wrap">
                  <input
                    type={showKeys.geminiKey ? 'text' : 'password'}
                    className="settings-input"
                    value={local.geminiKey}
                    onChange={(e) => update('geminiKey', e.target.value)}
                    placeholder="AIza..."
                    autoComplete="off"
                  />
                  <button className="btn btn-icon" onClick={() => toggleShow('geminiKey')}>
                    {showKeys.geminiKey ? '🙈' : '👁️'}
                  </button>
                </div>
                <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer" className="settings-link">
                  Get API key ↗
                </a>
              </label>
              <label className="settings-label">
                Model
                <select className="settings-select" value={local.geminiModel} onChange={(e) => update('geminiModel', e.target.value)}>
                  {MODELS.gemini.map((m) => <option key={m}>{m}</option>)}
                </select>
              </label>
            </section>
          )}

          {/* GitHub Models */}
          {local.selectedProvider === 'github' && (
            <section className="settings-section">
              <h3>GitHub Models Configuration</h3>
              <p className="settings-hint">
                Uses the GitHub Models inference endpoint (requires a GitHub Personal Access Token with <code>models:read</code> permission or a Copilot subscription).
              </p>
              <label className="settings-label">
                GitHub Token
                <div className="key-input-wrap">
                  <input
                    type={showKeys.githubToken ? 'text' : 'password'}
                    className="settings-input"
                    value={local.githubToken}
                    onChange={(e) => update('githubToken', e.target.value)}
                    placeholder="ghp_..."
                    autoComplete="off"
                  />
                  <button className="btn btn-icon" onClick={() => toggleShow('githubToken')}>
                    {showKeys.githubToken ? '🙈' : '👁️'}
                  </button>
                </div>
                <a href="https://github.com/settings/tokens" target="_blank" rel="noreferrer" className="settings-link">
                  Generate token ↗
                </a>
              </label>
              <label className="settings-label">
                Model
                <select className="settings-select" value={local.githubModel} onChange={(e) => update('githubModel', e.target.value)}>
                  {MODELS.github.map((m) => <option key={m}>{m}</option>)}
                </select>
              </label>
            </section>
          )}

          {/* About */}
          <section className="settings-section settings-about">
            <h3>About</h3>
            <p>API keys are stored locally on your machine in the Electron user-data directory and are never transmitted anywhere except to the selected AI provider.</p>
          </section>
        </div>

        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={() => setShowSettings(false)}>Cancel</button>
          <button className="btn btn-primary" onClick={save}>Save</button>
        </div>
      </div>
    </div>
  )
}

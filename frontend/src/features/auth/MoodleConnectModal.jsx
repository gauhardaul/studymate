import React, { useState } from 'react'
import { api } from '../../services/api.js'
import { Icons } from '../../components/ui/Icons.jsx'
import { Modal } from '../../components/ui/Primitives.jsx'

export function MoodleConnectModal({ token, moodleConnected, reason, onClose, onDone }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async e => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await api('/api/sdu/moodle/connect', token, {
        method: 'POST',
        body: JSON.stringify({ username: username.trim(), password }),
      })
      onDone('connected')
    } catch (err) {
      setPassword('')
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const disconnect = async () => {
    setError('')
    setBusy(true)
    try {
      await api('/api/sdu/moodle/connect', token, { method: 'DELETE' })
      onDone('disconnected')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title={moodleConnected ? 'Manage Moodle connection' : 'Connect Moodle'}
      subtitle={reason || 'Use your moodle.sdu.edu.kz username and password.'}
      onClose={onClose}
      busy={busy}
    >
      <form onSubmit={submit}>
        <div className="modal-body">
          <div className="field-group">
            <label className="field-label" htmlFor="moodle-username">Moodle username</label>
            <div className="input-container">
              <div className="input-icon-left"><Icons.User size={16} /></div>
              <input
                id="moodle-username"
                className="input-field"
                value={username}
                onChange={e => setUsername(e.target.value)}
                placeholder="e.g. 240103118 or name.surname"
                autoComplete="username"
                required
                autoFocus
              />
            </div>
          </div>
          <div className="field-group">
            <label className="field-label" htmlFor="moodle-password">Password</label>
            <div className="input-container">
              <div className="input-icon-left"><Icons.Lock size={16} /></div>
              <input
                id="moodle-password"
                className="input-field has-right-btn"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Your moodle.sdu.edu.kz password"
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="input-btn-right"
                onClick={() => setShowPassword(v => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <Icons.EyeOff size={16} /> : <Icons.Eye size={16} />}
              </button>
            </div>
          </div>
          {error && <div className="alert-box alert-danger" role="alert"><Icons.AlertTriangle size={16} /><span>{error}</span></div>}
          <p className="moodle-privacy-note"><Icons.Shield size={15} /> Password is used once to sign in and is never stored.</p>
        </div>
        <div className={`modal-foot ${moodleConnected ? 'modal-foot-split' : ''}`}>
          {moodleConnected && (
            <button type="button" className="btn-danger" onClick={disconnect} disabled={busy}>
              Disconnect
            </button>
          )}
          <div className="modal-foot-end">
            <button type="button" className="btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={busy}>
              {busy ? 'Connecting…' : (moodleConnected ? 'Reconnect' : 'Connect Moodle')}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  )
}

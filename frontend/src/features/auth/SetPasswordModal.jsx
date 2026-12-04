import React, { useState } from 'react'
import { api } from '../../services/api.js'
import { Icons } from '../../components/ui/Icons.jsx'
import { Modal } from '../../components/ui/Primitives.jsx'

export function SetPasswordModal({ token, studentId, onClose }) {
  const [pw, setPw] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [done, setDone] = useState(false)

  const submit = async e => {
    e.preventDefault()
    if (pw.length < 6) return setErr('Password must be at least 6 characters')
    if (pw !== confirm) return setErr('Passwords do not match')
    setBusy(true); setErr('')
    try {
      await api('/api/me/password', token, { method: 'POST', body: JSON.stringify({ new_password: pw }) })
      setDone(true)
    } catch (e2) {
      setErr(e2.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title="Sign-in password"
      subtitle="Use this password with your Student ID on the sign-in page"
      onClose={onClose}
      busy={busy}
    >
      <form onSubmit={submit}>
        <div className="modal-body">
          {done ? (
            <div className="alert-box alert-success">
              <Icons.CheckCircle size={16} /> Saved. Sign in with {studentId || 'your Student ID'} and this password.
            </div>
          ) : (
            <>
              <label>
                New password
                <div style={{ position: 'relative' }}>
                  <input
                    type={show ? 'text' : 'password'}
                    value={pw}
                    onChange={e => setPw(e.target.value)}
                    placeholder="At least 6 characters"
                    autoComplete="new-password"
                    style={{ paddingRight: 42 }}
                    autoFocus
                  />
                  <button
                    type="button"
                    className="input-btn-right"
                    onClick={() => setShow(v => !v)}
                    aria-label={show ? 'Hide password' : 'Show password'}
                  >
                    {show ? <Icons.EyeOff size={16} /> : <Icons.Eye size={16} />}
                  </button>
                </div>
              </label>
              <label>
                Confirm password
                <input
                  type={show ? 'text' : 'password'}
                  value={confirm}
                  onChange={e => setConfirm(e.target.value)}
                  placeholder="Repeat password"
                  autoComplete="new-password"
                />
              </label>
              {err && <div className="alert-box alert-danger">{err}</div>}
            </>
          )}
        </div>
        <div className="modal-foot">
          {done ? (
            <button type="button" className="btn-primary" onClick={onClose}>Done</button>
          ) : (
            <>
              <button type="button" className="btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
              <button type="submit" className="btn-primary" disabled={busy || !pw || !confirm}>
                {busy ? 'Saving…' : 'Save password'}
              </button>
            </>
          )}
        </div>
      </form>
    </Modal>
  )
}

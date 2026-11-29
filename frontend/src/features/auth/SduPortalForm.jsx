import React, { useState } from 'react'
import { api } from '../../services/api.js'
import { Icons } from '../../components/ui/Icons.jsx'

export function SduPortalForm({ token, onDone, onCancel, allowTeacher = !token }) {
  const [portalType, setPortalType] = useState('student')
  const [step, setStep] = useState('password')
  const [studentId, setStudentId] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [pending, setPending] = useState(null)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const isTeacher = allowTeacher && portalType === 'teacher'

  const submitPassword = async e => {
    e.preventDefault()
    setError('')
    if (!studentId.trim() || !password) {
      setError(isTeacher ? 'Enter your SDU PMS username and password.' : 'Enter your SDU student number and password.')
      return
    }
    setBusy(true)
    try {
      const endpoint = isTeacher ? '/api/sdu/pms/login' : '/api/sdu/portal/login'
      const body = isTeacher
        ? { username: studentId.trim(), password }
        : { student_id: studentId.trim(), password }
      const res = await api(endpoint, token, { method: 'POST', body: JSON.stringify(body) })
      setPassword('')
      if (res.verification_required) {
        setPending(res.pending)
        setNotice(res.notice || 'SDU emailed you a 6-digit code.')
        setStep('code')
      } else {
        onDone(res)
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const submitCode = async e => {
    e.preventDefault()
    setError('')
    if (!/^\d{6}$/.test(code)) {
      setError('Enter the 6-digit code from the email.')
      return
    }
    setBusy(true)
    try {
      const endpoint = isTeacher ? '/api/sdu/pms/verify' : '/api/sdu/portal/verify'
      onDone(await api(endpoint, token, { method: 'POST', body: JSON.stringify({ pending, code }) }))
    } catch (err) {
      setError(err.message)
      if (/expired|sign in again/i.test(err.message)) {
        setStep('password')
        setCode('')
      }
    } finally {
      setBusy(false)
    }
  }

  const resendCode = async () => {
    if (!isTeacher || !pending || busy) return
    setBusy(true); setError('')
    try {
      const res = await api('/api/sdu/pms/resend', token, { method: 'POST', body: JSON.stringify({ pending }) })
      setPending(res.pending)
      if (res.notice) setNotice(res.notice)
    } catch (err) {
      setError(err.message)
      if (/expired|sign in again/i.test(err.message)) {
        setStep('password')
        setCode('')
      }
    } finally {
      setBusy(false)
    }
  }

  const signInDemoTeacher = async () => {
    if (!isTeacher || busy) return
    setBusy(true); setError('')
    try {
      onDone(await api('/api/sdu/pms/demo', null, { method: 'POST' }))
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return step === 'password' ? (
    <form onSubmit={submitPassword} className="login-form">
      {allowTeacher && (
        <div className="segmented-control" style={{ marginBottom: 4 }}>
          <button
            type="button"
            className={`segmented-btn ${portalType === 'student' ? 'active' : ''}`}
            onClick={() => { setPortalType('student'); setError(''); setStudentId('') }}
          >
            Student (my.sdu)
          </button>
          <button
            type="button"
            className={`segmented-btn ${portalType === 'teacher' ? 'active' : ''}`}
            onClick={() => { setPortalType('teacher'); setError(''); setStudentId('') }}
          >
            Teacher (pms.sdu)
          </button>
        </div>
      )}
      <div className="field-group">
        <label className="field-label" htmlFor="sduStudentId">{isTeacher ? 'SDU PMS username' : 'SDU student number'}</label>
        <div className="input-container">
          <div className="input-icon-left"><Icons.User size={16} /></div>
          <input
            id="sduStudentId"
            className="input-field"
            value={studentId}
            inputMode={isTeacher ? 'text' : 'numeric'}
            autoComplete="username"
            onChange={e => setStudentId(e.target.value)}
            placeholder={isTeacher ? 'e.g. name.surname' : 'e.g. 240103118'}
          />
        </div>
      </div>
      <div className="field-group">
        <label className="field-label" htmlFor="sduPassword">{isTeacher ? 'SDU PMS password' : 'SDU portal password'}</label>
        <div className="input-container">
          <div className="input-icon-left"><Icons.Lock size={16} /></div>
          <input
            id="sduPassword"
            className="input-field"
            type="password"
            value={password}
            autoComplete="current-password"
            onChange={e => setPassword(e.target.value)}
            placeholder={isTeacher ? 'Your pms.sdu.edu.kz password' : 'Your my.sdu.edu.kz password'}
          />
        </div>
        <small className="field-hint">
          Used once to sign in to {isTeacher ? 'pms.sdu.edu.kz' : 'my.sdu.edu.kz'}. StudyMate never stores it.
        </small>
      </div>
      {error && <div className="alert-box alert-danger"><Icons.AlertTriangle size={16} /><span>{error}</span></div>}
      <button className="btn-submit-primary" disabled={busy}>
        {busy ? (isTeacher ? 'Signing in to PMS…' : 'Signing in to SDU…') : (isTeacher ? 'Sign in as Teacher →' : 'Sign in with SDU →')}
      </button>
      {isTeacher && (
        <button type="button" className="btn-ghost btn-block" disabled={busy} onClick={signInDemoTeacher}>
          Try Demo Teacher (mock roster)
        </button>
      )}
      {onCancel && <button type="button" className="login-back" onClick={onCancel}>Cancel</button>}
    </form>
  ) : (
    <form onSubmit={submitCode} className="login-form">
      <div className="field-group">
        <label className="field-label" htmlFor="sduCode">Verification code</label>
        <input
          id="sduCode"
          className="input-field code-input"
          value={code}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          placeholder="000000"
          autoFocus
        />
        <small className="field-hint">{notice}</small>
      </div>
      {error && <div className="alert-box alert-danger"><Icons.AlertTriangle size={16} /><span>{error}</span></div>}
      <button className="btn-submit-primary" disabled={busy}>{busy ? 'Checking code…' : 'Verify and continue →'}</button>
      {isTeacher && (
        <button type="button" className="login-back" disabled={busy} onClick={resendCode}>Resend code</button>
      )}
      <button type="button" className="login-back" onClick={() => { setStep('password'); setCode(''); setError('') }}>
        ← Back
      </button>
    </form>
  )
}

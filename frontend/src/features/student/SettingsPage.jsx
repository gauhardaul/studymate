import React, { useState } from 'react'
import { api } from '../../services/api.js'
import { initials } from '../../utils/format.js'
import { Icons } from '../../components/ui/Icons.jsx'
import { Segmented, Status, Tabs } from '../../components/ui/Primitives.jsx'
import { SetPasswordModal } from '../auth/SetPasswordModal.jsx'

export function SettingsPage({
  sduData,
  sduLoading,
  sduStatus,
  deadlines,
  onConnectSdu,
  onDisconnectSdu,
  onSyncSdu,
  onOpenMoodle,
  user,
  token,
  onUpdateUser,
  theme,
  setTheme,
}) {
  const [section, setSection] = useState('profile') // 'profile' | 'accounts' | 'security'
  const [showPassword, setShowPassword] = useState(false)
  const [nameInput, setNameInput] = useState(user?.name || '')
  const [savingName, setSavingName] = useState(false)
  const [nameMsg, setNameMsg] = useState('')
  const [nameErr, setNameErr] = useState('')

  const p = sduData?.profile || {}
  const connected = !!sduStatus?.connected
  const demo = !!sduStatus?.demo_mode
  const moodleConnected = !!deadlines?.data?.moodle_connected
  const moodleAvailable = !!deadlines?.data?.available

  const saveDisplayName = async e => {
    e.preventDefault()
    if (!nameInput.trim()) return
    setSavingName(true); setNameMsg(''); setNameErr('')
    try {
      await api('/api/me/profile', token, {
        method: 'PUT',
        body: JSON.stringify({ name: nameInput.trim() }),
      })
      onUpdateUser?.({ ...user, name: nameInput.trim() })
      setNameMsg('Display name updated.')
    } catch (err) {
      setNameErr(err.message)
    } finally {
      setSavingName(false)
    }
  }

  return (
    <div className="page page-narrow page-fade">
      <Tabs
        label="Settings section"
        value={section}
        onChange={setSection}
        options={[
          { id: 'profile', label: 'Profile' },
          { id: 'accounts', label: 'Connected Accounts' },
          { id: 'security', label: 'Security & Appearance' },
        ]}
      />

      {section === 'profile' && (
        <article className="card">
          <div className="profile-head">
            <div className="avatar avatar-lg">{initials(p.fullname || user?.name)}</div>
            <div>
              <h2>{p.fullname || user?.name}</h2>
              <span className="muted">Student ID {p.student_id || user?.student_id || '—'}</span>
            </div>
          </div>

          <dl className="kv">
            <div>
              <dt>Email</dt>
              <dd>{p.email || user?.email || (p.student_id ? `${p.student_id}@sdu.edu.kz` : '—')}</dd>
            </div>
            {p.faculty && (
              <div>
                <dt>Faculty</dt>
                <dd>{p.faculty}</dd>
              </div>
            )}
            {p.program && (
              <div>
                <dt>Program</dt>
                <dd>{p.program}{p.course_year ? ` · Year ${p.course_year}` : ''}</dd>
              </div>
            )}
          </dl>

          <form onSubmit={saveDisplayName} className="form-stack" style={{ marginTop: 20, paddingTop: 18, borderTop: '1px solid var(--border)' }}>
            <label htmlFor="settings-display-name">
              Display name
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  id="settings-display-name"
                  className="input"
                  value={nameInput}
                  onChange={e => { setNameInput(e.target.value); setNameMsg('') }}
                  maxLength={100}
                />
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={savingName || !nameInput.trim() || nameInput.trim() === (user?.name || '')}
                >
                  {savingName ? 'Saving…' : 'Save'}
                </button>
              </div>
            </label>
            {nameMsg && <span className="tone-success" style={{ fontSize: 13 }} role="status">{nameMsg}</span>}
            {nameErr && <div className="alert-box alert-danger">{nameErr}</div>}
          </form>
        </article>
      )}

      {section === 'accounts' && (
        <article className="card">
          <header className="card-head">
            <h2>Connected university accounts</h2>
          </header>

          <div className="connection-card">
            <div className="connection-meta">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <b>SDU Platform (my.sdu.edu.kz)</b>
                <Status tone={!connected ? 'neutral' : demo ? 'warning' : 'success'}>
                  {!connected ? 'Not connected' : demo ? 'Demo mode' : 'Connected'}
                </Status>
              </div>
              <p>
                {connected
                  ? `Syncs your schedule, transcript, and attendance. Last sync: ${sduData?.lastFetched ? new Date(sduData.lastFetched).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '—'}.`
                  : 'Connect your SDU student portal to sync grades, timetable, and attendance.'}
              </p>
            </div>
            <div className="connection-actions">
              {connected ? (
                <>
                  <button type="button" className="btn-ghost btn-sm" onClick={onSyncSdu} disabled={sduLoading}>
                    <Icons.Refresh size={14} className={sduLoading ? 'spinning' : ''} />
                    {sduLoading ? 'Syncing…' : 'Sync now'}
                  </button>
                  <button type="button" className="btn-danger btn-sm" onClick={onDisconnectSdu}>
                    Disconnect
                  </button>
                </>
              ) : (
                <button type="button" className="btn-primary btn-sm" onClick={onConnectSdu}>
                  Connect SDU
                </button>
              )}
            </div>
          </div>

          <div className="connection-card">
            <div className="connection-meta">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <b>SDU Moodle (moodle.sdu.edu.kz)</b>
                <Status tone={moodleAvailable ? 'success' : moodleConnected ? 'warning' : 'neutral'}>
                  {moodleAvailable ? 'Connected' : moodleConnected ? 'Reconnect required' : 'Not connected'}
                </Status>
              </div>
              <p>
                {moodleAvailable
                  ? 'Syncing upcoming and overdue course assignment deadlines automatically.'
                  : moodleConnected
                    ? (deadlines?.data?.reason || 'Your Moodle session needs to be refreshed.')
                    : 'Connect Moodle to view and export upcoming assignment deadlines in Tasks & Deadlines.'}
              </p>
            </div>
            <div className="connection-actions">
              <button type="button" className={moodleAvailable ? 'btn-ghost btn-sm' : 'btn-primary btn-sm'} onClick={onOpenMoodle} disabled={!connected}>
                {moodleAvailable ? 'Manage Moodle' : moodleConnected ? 'Reconnect Moodle' : 'Connect Moodle'}
              </button>
            </div>
          </div>
        </article>
      )}

      {section === 'security' && (
        <div className="page" style={{ gap: 16 }}>
          <article className="card">
            <header className="card-head"><h2>Sign-in security</h2></header>
            <div className="connection-card" style={{ borderTop: 'none', paddingTop: 0, paddingBottom: 0 }}>
              <div className="connection-meta">
                <b>StudyMate password</b>
                <p>Set or update a password so you can sign in with your Student ID or email.</p>
              </div>
              <button type="button" className="btn-ghost btn-sm" onClick={() => setShowPassword(true)}>
                <Icons.Lock size={14} /> Set or change password
              </button>
            </div>
          </article>

          <article className="card">
            <header className="card-head"><h2>Appearance</h2></header>
            <div className="connection-card" style={{ borderTop: 'none', paddingTop: 0, paddingBottom: 0 }}>
              <div className="connection-meta">
                <b>Theme</b>
                <p>Choose a light or dark workspace appearance.</p>
              </div>
              <Segmented
                label="Color theme"
                value={theme}
                onChange={setTheme}
                options={[
                  { id: 'light', label: 'Light' },
                  { id: 'dark', label: 'Dark' },
                ]}
              />
            </div>
          </article>
        </div>
      )}

      {showPassword && (
        <SetPasswordModal
          token={token}
          studentId={p.student_id || user?.student_id}
          onClose={() => setShowPassword(false)}
        />
      )}
    </div>
  )
}

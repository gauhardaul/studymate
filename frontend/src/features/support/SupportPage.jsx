import React, { useCallback, useEffect, useState } from 'react'
import { api } from '../../services/api.js'
import { timeAgo } from '../../utils/format.js'
import { Icons } from '../../components/ui/Icons.jsx'
import { EmptyState, Modal, PageLoader, Status } from '../../components/ui/Primitives.jsx'

const SUPPORT_CATEGORIES = [
  { id: 'bug', label: 'Something is broken' },
  { id: 'question', label: 'Question' },
  { id: 'account', label: 'Account / sign-in' },
  { id: 'other', label: 'Other' },
]

const SUPPORT_STATUS = {
  open: { tone: 'warning', label: 'Waiting for reply' },
  answered: { tone: 'success', label: 'Answered' },
  closed: { tone: 'neutral', label: 'Closed' },
}

export function SupportForm({ token, defaultEmail = '', page, onSent, requireEmail }) {
  const [category, setCategory] = useState('bug')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [email, setEmail] = useState(defaultEmail)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  useEffect(() => {
    if (defaultEmail && !email) setEmail(defaultEmail)
  }, [defaultEmail])

  const submit = async e => {
    e.preventDefault()
    setErr('')
    if (subject.trim().length < 3) return setErr('Add a short subject (at least 3 characters).')
    if (message.trim().length < 10) return setErr('Describe the problem in a few words (at least 10 characters).')
    if ((requireEmail || email) && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      return setErr('Enter a valid email so we can reply.')
    }
    setBusy(true)
    try {
      await api('/api/support/tickets', token, {
        method: 'POST',
        body: JSON.stringify({
          category,
          subject: subject.trim(),
          message: message.trim(),
          email: email.trim() || null,
          page,
        }),
      })
      setSubject('')
      setMessage('')
      onSent?.(email.trim())
    } catch (e2) {
      setErr(e2.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="form-stack" onSubmit={submit}>
      <label>
        Topic
        <select className="select select-block" value={category} onChange={e => setCategory(e.target.value)}>
          {SUPPORT_CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
      </label>
      <label>
        Subject
        <input
          className="input"
          value={subject}
          onChange={e => setSubject(e.target.value)}
          maxLength={120}
          placeholder="e.g. Grades page shows an error"
        />
      </label>
      <label>
        Message
        <textarea
          className="input textarea"
          rows={5}
          value={message}
          onChange={e => setMessage(e.target.value)}
          maxLength={3000}
          placeholder="What happened, and what did you expect? Steps to reproduce help a lot."
        />
      </label>
      <label>
        Reply to email
        <input
          className="input"
          type="email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          maxLength={160}
          placeholder="you@example.com"
        />
      </label>
      {err && <div className="alert-box alert-danger">{err}</div>}
      <button type="submit" className="btn-primary" disabled={busy} style={{ alignSelf: 'flex-start' }}>
        <Icons.Send size={15} /> {busy ? 'Sending…' : 'Send to support'}
      </button>
    </form>
  )
}

export function SupportModal({ token, defaultEmail, page, onClose }) {
  const [sentTo, setSentTo] = useState(null)
  return (
    <Modal
      title="Contact support"
      subtitle="We reply to your email, usually within a day"
      onClose={onClose}
      footer={sentTo !== null ? <button type="button" className="btn-primary" onClick={onClose}>Done</button> : null}
    >
      <div className="modal-body modal-scroll">
        {sentTo !== null ? (
          <div className="alert-box alert-success">
            <Icons.CheckCircle size={16} /> Sent. We will reply to {sentTo || 'your email'}.
          </div>
        ) : (
          <SupportForm token={token} defaultEmail={defaultEmail} page={page} requireEmail={!token} onSent={setSentTo} />
        )}
      </div>
    </Modal>
  )
}

function SupportThread({ token, ticket, onChanged }) {
  const [reply, setReply] = useState('')
  const [busy, setBusy] = useState(false)

  const send = async e => {
    e.preventDefault()
    if (!reply.trim()) return
    setBusy(true)
    try {
      await api(`/api/support/tickets/${ticket.id}/messages`, token, {
        method: 'POST',
        body: JSON.stringify({ message: reply.trim() }),
      })
      setReply('')
      onChanged()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="thread">
      {ticket.messages.map(m => (
        <div key={m.id} className={`bubble ${m.author === 'admin' ? 'bubble-admin' : ''}`}>
          <span className="bubble-meta">{m.author === 'admin' ? 'StudyMate support' : 'You'} · {timeAgo(m.created_at)}</span>
          <p>{m.body}</p>
        </div>
      ))}
      {ticket.status !== 'closed' && (
        <form className="thread-reply" onSubmit={send}>
          <input
            className="input"
            value={reply}
            onChange={e => setReply(e.target.value)}
            placeholder="Write a follow-up…"
            maxLength={3000}
          />
          <button type="submit" className="btn-ghost" disabled={busy || !reply.trim()}>Send</button>
        </form>
      )}
    </div>
  )
}

export function SupportPage({ token, defaultEmail, page }) {
  const [tickets, setTickets] = useState(null)
  const [openId, setOpenId] = useState(null)
  const [sentTo, setSentTo] = useState(null)

  const load = useCallback(() => {
    api('/api/support/tickets', token)
      .then(d => setTickets(d.items))
      .catch(() => setTickets([]))
  }, [token])

  useEffect(() => { load() }, [load])

  return (
    <div className="page page-fade">
      <section className="split-wide">
        <section className="section-open">
          <header className="section-head">
            <h2>New request</h2>
            <span className="section-head-meta">Typical reply within 1 day</span>
          </header>
          <div className="card">
            {sentTo !== null && (
              <div className="alert-box alert-success" style={{ marginBottom: 14 }}>
                <Icons.CheckCircle size={16} /> Sent. We will reply to {sentTo || 'your email'} and here.
              </div>
            )}
            <SupportForm token={token} defaultEmail={defaultEmail} page={page} onSent={to => { setSentTo(to); load() }} />
          </div>
        </section>

        <section className="section-open">
          <header className="section-head">
            <h2>Your requests</h2>
            <span className="count-pill">{tickets?.length || 0}</span>
          </header>
          <div className="sheet">
            {!tickets ? (
              <PageLoader label="Loading requests…" />
            ) : !tickets.length ? (
              <EmptyState
                icon={<Icons.Mail size={20} />}
                title="No requests yet"
                text="Replies from support will appear here and in your email."
              />
            ) : (
              <ul className="course-list">
                {tickets.map(t => {
                  const st = SUPPORT_STATUS[t.status] || SUPPORT_STATUS.open
                  const catLabel = SUPPORT_CATEGORIES.find(c => c.id === t.category)?.label
                  return (
                    <li key={t.id}>
                      <button
                        type="button"
                        className="course-row request-row ticket-row"
                        aria-expanded={openId === t.id}
                        onClick={() => setOpenId(openId === t.id ? null : t.id)}
                      >
                        <span className="course-main">
                          <b>{t.subject}</b>
                          <span>#{t.id}{catLabel ? ` · ${catLabel}` : ''} · {timeAgo(t.updated_at)}</span>
                        </span>
                        <Status tone={st.tone}>{st.label}</Status>
                      </button>
                      {openId === t.id && <SupportThread token={token} ticket={t} onChanged={load} />}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </section>
      </section>
    </div>
  )
}

import React, { useCallback, useEffect, useState } from 'react'
import { api } from '../../services/api.js'
import { notifTarget } from '../../app/navigation.js'
import { Icons } from '../../components/ui/Icons.jsx'
import { EmptyState, PageLoader } from '../../components/ui/Primitives.jsx'
import { NotifRow } from '../../components/NotificationsDropdown.jsx'

export function NotificationsPage({ token, onUnreadChange, onSelectTab }) {
  const [notifs, setNotifs] = useState(null)
  const [error, setError] = useState('')
  const [marking, setMarking] = useState(false)

  const load = useCallback(() => {
    api('/api/student/notifications', token)
      .then(d => { setNotifs(d.items); onUnreadChange(d.unread_count) })
      .catch(e => setError(e.message))
  }, [token, onUnreadChange])

  useEffect(() => { load() }, [load])

  const markRead = async id => {
    try {
      await api(`/api/student/notifications/${id}/read`, token, { method: 'POST' })
      setNotifs(prev => prev.map(n => n.id === id ? { ...n, read: true } : n))
      onUnreadChange(prev => Math.max(0, prev - 1))
    } catch (e) { setError(e.message) }
  }

  const markAll = async () => {
    setMarking(true)
    const unread = (notifs || []).filter(n => !n.read)
    try {
      await Promise.all(unread.map(n => api(`/api/student/notifications/${n.id}/read`, token, { method: 'POST' })))
      setNotifs(prev => prev.map(n => ({ ...n, read: true })))
      onUnreadChange(0)
    } catch (e) { setError(e.message) }
    finally { setMarking(false) }
  }

  if (error) return <div className="page page-narrow"><div className="alert-box alert-danger">{error}</div></div>
  if (!notifs) return <PageLoader label="Loading notifications…" />

  const unreadCount = notifs.filter(n => !n.read).length

  return (
    <div className="page page-narrow page-fade">
      <div className="toolbar">
        <span className="muted">{unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}</span>
        {unreadCount > 0 && (
          <button type="button" className="btn-ghost btn-sm" onClick={markAll} disabled={marking}>
            <Icons.Check size={14} /> {marking ? 'Marking…' : 'Mark all read'}
          </button>
        )}
      </div>

      <article className="card card-flush">
        {notifs.length === 0 ? (
          <EmptyState
            icon={<Icons.CheckCircle size={20} />}
            title="You're all caught up"
            text="No academic notifications on your account."
          />
        ) : (
          <ul className="notif-list">
            {notifs.map(n => {
              const target = notifTarget(n.type)
              return (
                <NotifRow key={n.id} n={n} onOpen={() => !n.read && markRead(n.id)}>
                  {(target || n.course) && (
                    <div className="notif-actions" onClick={e => e.stopPropagation()}>
                      {target && (
                        <button
                          type="button"
                          className="link-btn"
                          onClick={() => {
                            if (!n.read) markRead(n.id)
                            onSelectTab?.(target.tab)
                          }}
                        >
                          {target.label}
                        </button>
                      )}
                      {n.course && (
                        <a className="link-btn" href={`mailto:advisor@sdu.edu.kz?subject=Regarding ${encodeURIComponent(n.course)}`}>
                          Contact advisor
                        </a>
                      )}
                    </div>
                  )}
                </NotifRow>
              )
            })}
          </ul>
        )}
      </article>
    </div>
  )
}

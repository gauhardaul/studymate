import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api } from '../../services/api.js'
import { nextWeekdaySlots, shortLabel } from '../../utils/format.js'
import { Icons } from '../../components/ui/Icons.jsx'
import { EmptyState, Modal, PageLoader, ProgressBar, Status, Tabs } from '../../components/ui/Primitives.jsx'
import { SduOnboardCard } from '../auth/SduOnboardCard.jsx'
import { DifficultForecast } from '../monitoring/AcademicRiskPage.jsx'

const COMPARISON_ROW_HEIGHT = 36

function TutoringModal({ token, courses, defaultCourse, onClose, onCreated }) {
  const slots = useMemo(() => nextWeekdaySlots(), [])
  const [course, setCourse] = useState(defaultCourse || courses[0] || '')
  const [time, setTime] = useState(slots[0])
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const submit = async e => {
    e.preventDefault()
    setBusy(true); setErr('')
    try {
      await api('/api/student/tutoring', token, {
        method: 'POST',
        body: JSON.stringify({ course, preferred_time: time, note: note || null }),
      })
      onCreated()
      onClose()
    } catch (e2) {
      setErr(e2.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title="Request tutoring"
      subtitle="Your teacher sees the request and confirms a time"
      onClose={onClose}
      busy={busy}
    >
      <form onSubmit={submit}>
        <div className="modal-body">
          <label>
            Course
            <select value={course} onChange={e => setCourse(e.target.value)}>
              {courses.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label>
            Preferred time
            <select value={time} onChange={e => setTime(e.target.value)}>
              {slots.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </label>
          <label>
            What do you need help with? (optional)
            <textarea rows={3} value={note} onChange={e => setNote(e.target.value)} maxLength={300} />
          </label>
          {err && <div className="alert-box alert-danger">{err}</div>}
        </div>
        <div className="modal-foot">
          <button type="button" className="btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="btn-primary" disabled={busy || !course}>
            {busy ? 'Sending…' : 'Send request'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function ComparisonTick({ x, y, payload }) {
  return (
    <text x={x} y={y} dy={4} textAnchor="end" fill="var(--text-secondary)" fontSize={12}>
      <title>{payload.value}</title>
      {shortLabel(payload.value, 30)}
    </text>
  )
}

function ComparisonTooltip({ active, payload, average }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  const delta = average != null ? Math.round((row.score - average) * 10) / 10 : null
  return (
    <div className="chart-tip">
      <b>{row.course}</b>
      <span>
        {row.letter
          ? `${row.letter} · SDU shows a letter only (${row.score}%+)`
          : `${row.score}%${delta != null ? ` · ${delta >= 0 ? '+' : ''}${delta} vs your average` : ''}`}
      </span>
    </div>
  )
}

function SubjectComparisonCard({ ranked, average, strengths, threshold }) {
  const data = [...ranked].sort((a, b) => b.score - a.score)
  if (data.length < 2) return null
  const strengthNames = strengths.map(s => s.course)

  return (
    <article className="card">
      <header className="card-head">
        <h2>Subject comparison</h2>
        {average != null && <span className="muted tabular">Your average {average}%</span>}
      </header>
      <div style={{ width: '100%', height: data.length * COMPARISON_ROW_HEIGHT + 30 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, left: 4, bottom: 0 }} barCategoryGap={8}>
            <CartesianGrid horizontal={false} stroke="var(--border)" />
            <XAxis type="number" domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} stroke="var(--text-muted)" fontSize={12} tickLine={false} axisLine={false} />
            <YAxis type="category" dataKey="course" width={210} tick={<ComparisonTick />} tickLine={false} axisLine={false} />
            <Tooltip content={<ComparisonTooltip average={average} />} cursor={{ fill: 'var(--surface-2)' }} />
            {average != null && <ReferenceLine x={average} stroke="var(--text-muted)" strokeDasharray="4 4" />}
            <Bar dataKey="score" fill="var(--accent)" radius={[0, 4, 4, 0]} maxBarSize={16} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="strengths-line">
        {strengthNames.length ? (
          <>Academic strengths: {strengthNames.map(name => <span key={name} className="tag tag-success">{name}</span>)}</>
        ) : (
          <span className="muted">No subject above {threshold}% yet — your academic strengths will appear here once one is.</span>
        )}
      </p>
    </article>
  )
}

const RESOURCE_LABELS = { video: 'Lectures', practice: 'Practice', library: 'Library' }

function ResourceList({ items = [] }) {
  if (!items.length) return null
  return (
    <ul className="resource-list" aria-label="Study resources">
      {items.map(r => (
        <li key={r.kind + r.url}>
          <span className="resource-kind">{RESOURCE_LABELS[r.kind] || r.kind}</span>
          <a href={r.url} target="_blank" rel="noopener noreferrer">{r.title}</a>
        </li>
      ))}
    </ul>
  )
}

export function InsightsPage({ token, sduStatus, onConnect }) {
  const [data, setData] = useState(null)
  const [err, setErr] = useState('')
  const [view, setView] = useState('plan') // 'plan' | 'analytics'
  const [tutoringFor, setTutoringFor] = useState(null)

  const load = useCallback(() => {
    api('/api/student/insights', token)
      .then(setData)
      .catch(e => setErr(e.message))
  }, [token])

  useEffect(() => { load() }, [load])

  if (!sduStatus?.connected) return <SduOnboardCard onConnect={onConnect} />
  if (err) return <div className="page page-narrow"><div className="alert-box alert-danger">{err}</div></div>
  if (!data) return <PageLoader label="Analyzing your academic insights…" />

  const toggle = async task => {
    setData(prev => ({
      ...prev,
      study_plan: (() => {
        const tasks = prev.study_plan.tasks.map(t => (t.id === task.id ? { ...t, done: !t.done } : t))
        const done = tasks.filter(t => t.done).length
        return { ...prev.study_plan, tasks, done, completion_rate: tasks.length ? Math.round((done / tasks.length) * 100) : null }
      })(),
    }))
    try {
      await api(`/api/student/study-tasks/${task.id}`, token, { method: 'POST', body: JSON.stringify({ done: !task.done }) })
    } catch {
      load()
    }
  }

  const weak = data.weak_subjects || []
  const plan = data.study_plan || { tasks: [], done: 0, total: 0 }
  const courseNames = (data.ranked || []).map(r => r.course)
  const strengthNames = (data.strengths || []).map(st => st.course)

  return (
    <div className="page page-fade">
      {/* Separate actionable recommendations from historical/comparative analytics */}
      <div className="toolbar">
        <Tabs
          label="Insights view"
          value={view}
          onChange={setView}
          options={[
            { id: 'plan', label: 'Recommendations & Study Plan', badge: weak.length || null },
            { id: 'analytics', label: 'Subject Comparisons & Forecasts' },
          ]}
        />
        {courseNames.length > 0 && (
          <button type="button" className="btn-ghost btn-sm" onClick={() => setTutoringFor(weak[0]?.course || courseNames[0])}>
            <Icons.Mail size={14} /> Request tutoring
          </button>
        )}
      </div>

      {view === 'plan' ? (
        <>
          <section className="split-wide">
            <div className="section-open">
              <header className="section-head">
                <h2>{data.term_label || 'This term'} · weakest first</h2>
                <span className="section-head-meta">Flagged below {data.threshold}%</span>
              </header>
              <div className="sheet">
                {data.ranked.length ? (
                  <ul className="course-list">
                    {data.ranked.map(r => (
                      <li key={r.code + r.course} className="course-row">
                        <div className="course-main">
                          <b>
                            {r.course}
                            {r.weak && weak[0]?.course === r.course && <span className="tag tag-danger" style={{ marginLeft: 8 }}>#1 priority</span>}
                            {strengthNames.includes(r.course) && <span className="tag tag-success" style={{ marginLeft: 8 }}>Strength</span>}
                          </b>
                          <span>
                            {r.topic_gap
                              ? <>Weakest part: {r.topic_gap.name} · {r.topic_gap.score}%</>
                              : r.letter ? 'Letter grade only from SDU' : 'No assessment breakdown from SDU'}
                          </span>
                        </div>
                        <span className={`course-score ${r.weak ? 'tone-danger' : ''}`}>{r.letter || `${r.score}%`}</span>
                        <span className={`dot dot-${r.weak ? 'danger' : r.score < 75 ? 'warning' : 'success'}`} style={{ justifySelf: 'end' }} />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState icon={<Icons.Book size={20} />} title="No grades this term yet" text="Subjects appear once grades are published." />
                )}
              </div>
            </div>

            <aside className="rail-panel">
              <header className="section-head" style={{ marginBottom: 14 }}>
                <h2>Study plan</h2>
                {plan.total > 0 && <span className="section-head-meta tabular">{plan.done} / {plan.total} done</span>}
              </header>
              {weak.length ? (
                <>
                  <ProgressBar pct={plan.completion_rate || 0} tone="success" label="Study plan completion" />
                  {weak.map(w => (
                    <div key={w.course} className="plan-group">
                      <div className="plan-head">
                        <b>{w.course}</b>
                        <button type="button" className="link-btn" onClick={() => setTutoringFor(w.course)}>Request tutoring</button>
                      </div>
                      <ul className="task-list">
                        {plan.tasks.filter(t => t.course === w.course).map(t => (
                          <li key={t.id}>
                            <label className={`task ${t.done ? 'done' : ''}`}>
                              <input type="checkbox" checked={t.done} onChange={() => toggle(t)} />
                              <span>{t.text}</span>
                            </label>
                          </li>
                        ))}
                      </ul>
                      <ResourceList items={w.resources} />
                    </div>
                  ))}
                </>
              ) : (
                <div className="form-stack">
                  <div className="alert-box alert-success">
                    <Icons.CheckCircle size={16} />
                    <span>All graded courses this term are at or above {data.threshold}%.</span>
                  </div>
                  {strengthNames.length > 0 && (
                    <div>
                      <span className="overview-eyebrow">Top strengths</span>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                        {strengthNames.map(name => <span key={name} className="tag tag-success">{name}</span>)}
                      </div>
                    </div>
                  )}
                  {data.average != null && (
                    <p className="muted" style={{ fontSize: 13 }}>
                      Term average is <strong className="tabular" style={{ color: 'var(--text-primary)' }}>{data.average}%</strong>. Need help preparing for finals? You can request a faculty tutoring session anytime.
                    </p>
                  )}
                </div>
              )}
            </aside>
          </section>

          {data.tutoring_requests?.length > 0 && (
            <section className="section-open">
              <header className="section-head">
                <h2>Tutoring requests</h2>
                <button type="button" className="link-btn" onClick={() => setTutoringFor(courseNames[0] || '')}>New request</button>
              </header>
              <div className="sheet">
                <ul className="course-list">
                  {data.tutoring_requests.map(r => (
                    <li key={r.id} className="course-row request-row">
                      <div className="course-main">
                        <b>{r.course}</b>
                        <span>{r.preferred_time}{r.note ? ` · ${r.note}` : ''}</span>
                      </div>
                      <Status tone="warning">Requested</Status>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}
        </>
      ) : (
        <>
          <SubjectComparisonCard
            ranked={data.ranked}
            average={data.average}
            strengths={data.strengths || []}
            threshold={data.strength_threshold}
          />
          <DifficultForecast api={api} token={token} />
        </>
      )}

      {tutoringFor !== null && (
        <TutoringModal
          token={token}
          courses={courseNames.length ? courseNames : [tutoringFor]}
          defaultCourse={tutoringFor}
          onClose={() => setTutoringFor(null)}
          onCreated={load}
        />
      )}
    </div>
  )
}

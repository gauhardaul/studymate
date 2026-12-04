import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api } from '../../services/api.js'
import { nextWeekdaySlots, shortLabel } from '../../utils/format.js'
import { Icons } from '../../components/ui/Icons.jsx'
import { EmptyState, KpiBand, KpiCell, Modal, PageLoader, ProgressBar, Status, Tabs } from '../../components/ui/Primitives.jsx'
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
        {average != null && <span className="muted tabular">Term average {average}%</span>}
      </header>
      <div style={{ width: '100%', minHeight: data.length * COMPARISON_ROW_HEIGHT + 36 }}>
        <ResponsiveContainer width="100%" height={data.length * COMPARISON_ROW_HEIGHT + 36} minWidth={240} debounce={0}>
          <BarChart data={data} layout="vertical" margin={{ top: 14, right: 44, left: 4, bottom: 0 }} barCategoryGap={8}>
            <CartesianGrid horizontal={false} stroke="var(--border)" />
            <XAxis type="number" domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} stroke="var(--text-muted)" fontSize={12} tickLine={false} axisLine={false} />
            <YAxis type="category" dataKey="course" width={210} tick={<ComparisonTick />} tickLine={false} axisLine={false} />
            <Tooltip content={<ComparisonTooltip average={average} />} cursor={{ fill: 'var(--surface-2)' }} />
            {average != null && (
              <ReferenceLine
                x={average}
                stroke="var(--text-muted)"
                strokeDasharray="4 4"
                label={{ value: `Avg ${average}%`, position: 'top', fill: 'var(--text-muted)', fontSize: 11 }}
              />
            )}
            <Bar dataKey="score" fill="var(--accent)" radius={[0, 4, 4, 0]} maxBarSize={16} isAnimationActive={false}>
              <LabelList dataKey="score" position="right" formatter={v => `${v}%`} fill="var(--text-secondary)" fontSize={11.5} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      {!strengthNames.length && (
        <p className="strengths-line">
          <span className="muted">No subject above {threshold}% yet — your academic strengths will appear here once one is.</span>
        </p>
      )}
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

  const ranked = data.ranked || []
  const weak = data.weak_subjects || []
  const plan = data.study_plan || { tasks: [], done: 0, total: 0 }
  const courseNames = ranked.map(r => r.course)
  const strengthNames = (data.strengths || []).map(st => st.course)
  const noBreakdownCount = ranked.filter(r => !r.topic_gap && !r.letter).length

  return (
    <div className="page page-fade">
      {/* 1. Compact Full-Width Performance Summary Band */}
      <KpiBand weighted compact label="Term performance summary">
        <KpiCell
          lead
          label={`${data.term_label || 'This term'} average`}
          value={data.average != null ? `${data.average}%` : '—'}
          foot={<span className="muted">Across {ranked.length} graded {ranked.length === 1 ? 'course' : 'courses'}</span>}
        />
        <KpiCell
          label="Academic strengths"
          value={strengthNames.length}
          unit={ranked.length ? `/ ${ranked.length} courses` : undefined}
          foot={
            strengthNames.length ? (
              <div className="insights-strengths-inline">
                {strengthNames.slice(0, 2).map(name => (
                  <span key={name} className="tag tag-success insights-strength-tag" title={name}>{name}</span>
                ))}
                {strengthNames.length > 2 && <span className="muted">+{strengthNames.length - 2}</span>}
              </div>
            ) : (
              <span className="muted">Scored above {data.strength_threshold}%</span>
            )
          }
        />
        <KpiCell
          label="Attention needed"
          value={weak.length}
          valueClassName={weak.length ? 'tone-danger' : 'tone-success'}
          foot={
            <Status tone={weak.length ? 'danger' : 'success'}>
              {weak.length
                ? `${weak.length} below ${data.threshold}% pass threshold`
                : `All courses at or above ${data.threshold}%`}
            </Status>
          }
        />
      </KpiBand>

      {/* 2. Short Tab Labels + Tutoring CTA on Single Clean Row */}
      <div className="tabs-row">
        <Tabs
          label="Insights view"
          value={view}
          onChange={setView}
          options={[
            { id: 'plan', label: 'Performance', badge: weak.length || null },
            { id: 'analytics', label: 'Charts & Forecasts' },
          ]}
        />
        {courseNames.length > 0 && (
          <div className="toolbar-end">
            <button type="button" className="btn-ghost btn-sm" onClick={() => setTutoringFor(weak[0]?.course || courseNames[0])}>
              <Icons.Mail size={14} /> Request tutoring
            </button>
          </div>
        )}
      </div>

      {view === 'plan' ? (
        <div className="page" style={{ gap: 24 }} role="tabpanel">
          {/* Priority Study Plan (shown prominently only when weak subjects exist) */}
          {weak.length > 0 && (
            <section className="card">
              <header className="card-head" style={{ marginBottom: 12 }}>
                <div>
                  <h2>Priority study plan</h2>
                  <p className="muted" style={{ fontSize: 12.5, marginTop: 2 }}>Actionable tasks for subjects below {data.threshold}%</p>
                </div>
                {plan.total > 0 && <span className="muted tabular">{plan.done} / {plan.total} done</span>}
              </header>
              <ProgressBar pct={plan.completion_rate || 0} tone="success" label="Study plan completion" />
              <div className="insights-plan-grid">
                {weak.map(w => (
                  <div key={w.course} className="insights-plan-card">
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
              </div>
            </section>
          )}

          {/* Full-Width Subject Performance Table (Zero Empty Column, Zero Repetitive Subtext) */}
          <section className="section-open">
            <header className="section-head">
              <h2>{data.term_label || 'This term'} · subject standing</h2>
              <span className="section-head-meta">Weakest first · flagged below {data.threshold}%</span>
            </header>

            <div className="sheet">
              {ranked.length ? (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Course</th>
                        <th>Standing</th>
                        <th className="col-num">vs. Avg</th>
                        <th className="col-num">Score</th>
                        <th className="col-num">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ranked.map(r => {
                        const isTopWeak = r.weak && weak[0]?.course === r.course
                        const isStrength = strengthNames.includes(r.course)
                        const barTone = r.weak ? 'danger' : r.score < 75 ? 'warning' : 'success'
                        const delta = data.average != null && r.score != null
                          ? Math.round((r.score - data.average) * 10) / 10
                          : null

                        return (
                          <tr key={r.code + r.course}>
                            <td>
                              <div className="course-main">
                                <b>{r.course}</b>
                                {r.topic_gap ? (
                                  <span>Weakest area: {r.topic_gap.name} · {r.topic_gap.score}%</span>
                                ) : r.letter ? (
                                  <span>Letter grade from SDU</span>
                                ) : null}
                              </div>
                            </td>
                            <td>
                              <div className="insights-bar-cell">
                                <ProgressBar pct={r.score ?? 0} tone={barTone} />
                              </div>
                            </td>
                            <td className="col-num">
                              {delta != null ? (
                                <span className={`insights-delta ${delta > 0 ? 'tone-success' : delta < 0 ? 'tone-warning' : 'muted'}`}>
                                  {delta > 0 ? `+${delta}` : delta}%
                                </span>
                              ) : (
                                <span className="muted">—</span>
                              )}
                            </td>
                            <td className={`col-num ${r.weak ? 'tone-danger' : ''}`}>
                              <b>{r.letter || `${r.score}%`}</b>
                            </td>
                            <td className="col-num">
                              {isTopWeak ? (
                                <span className="tag tag-danger">#1 priority</span>
                              ) : r.weak ? (
                                <span className="tag tag-danger">Needs focus</span>
                              ) : isStrength ? (
                                <span className="tag tag-success">Strength</span>
                              ) : r.score < 75 ? (
                                <span className="tag tag-warning">Watch</span>
                              ) : (
                                <span className="muted" style={{ fontSize: 12.5 }}>On track</span>
                              )}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState icon={<Icons.Book size={20} />} title="No grades this term yet" text="Subjects appear once grades are published." />
              )}
            </div>

            {noBreakdownCount > 0 && (
              <p className="footnote" style={{ marginTop: 10 }}>
                SDU currently reports overall totals without per-assessment breakdowns for {noBreakdownCount} {noBreakdownCount === 1 ? 'course' : 'courses'} this term.
              </p>
            )}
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
        </div>
      ) : (
        <div className="page" style={{ gap: 20 }} role="tabpanel">
          <SubjectComparisonCard
            ranked={ranked}
            average={data.average}
            strengths={data.strengths || []}
            threshold={data.strength_threshold}
          />
          <DifficultForecast api={api} token={token} />
        </div>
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

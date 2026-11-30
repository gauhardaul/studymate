import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Area, Bar, BarChart, CartesianGrid, Cell, ComposedChart, LabelList, Line, LineChart,
  ReferenceArea, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import {
  LEVEL_TONE, RISK_TONE, SEVERITY_LABEL, SEVERITY_TONE,
  costLine, curveRows, lastSyncedLabel, riskTone, signed,
  simulationView, skipLine, skippedHours,
} from '../../monitoring.js'
import { fmtDay } from '../../utils/format.js'
import { Icons } from '../../components/ui/Icons.jsx'
import { EmptyState, PageLoader, Pill, Tabs } from '../../components/ui/Primitives.jsx'
import { SduOnboardCard } from '../auth/SduOnboardCard.jsx'

const SEVERITY_ORDER = { critical: 0, high: 1, medium: 2, low: 3, info: 4 }
const GROUP_LABELS = {
  high: 'High priority',
  medium: 'Watch & moderate',
  info: 'Informational notices',
}

function useOverview(api, token, version) {
  const [state, setState] = useState({ loading: true, data: null, error: '' })
  const load = useCallback(() => {
    api('/api/monitoring/overview', token)
      .then(data => setState({ loading: false, data, error: '' }))
      .catch(e => setState({ loading: false, data: null, error: e.message || 'Could not load monitoring data.' }))
  }, [api, token])
  useEffect(() => { load() }, [load, version])
  return [state, load]
}

function splitFactorText(text = '') {
  const m = /^(.*?)\s*\(([^()]+)\)\s*\.?$/.exec(String(text || '').trim())
  if (!m) return { main: text, note: '' }
  return { main: m[1].trim(), note: m[2].trim() }
}

function formatDataSource(src) {
  const map = {
    sdu_journal: 'SDU Academic Journal',
    sdu_live: 'SDU Live Portal',
    demo_mock: 'SDU Demo Dataset',
    demo: 'SDU Demo Dataset',
  }
  return map[String(src || '').toLowerCase()] || src || 'SDU synced records'
}

/* Deduplicate alerts that repeat the top verdict verbatim, then sort by priority */
function organizeRiskAlerts(rawAlerts = []) {
  const actionable = rawAlerts.filter(a => {
    const isDupSummary = a.type === 'ai_risk' || /^ai risk is \d+%/i.test(a.title || '')
    return !isDupSummary
  })
  const source = actionable.length ? actionable : rawAlerts
  const sorted = [...source].sort(
    (a, b) => (SEVERITY_ORDER[a.severity] ?? 5) - (SEVERITY_ORDER[b.severity] ?? 5)
  )
  const topThree = sorted.slice(0, 3)
  const extra = sorted.slice(3)

  const groupedExtra = { high: [], medium: [], info: [] }
  extra.forEach(a => {
    if (a.severity === 'critical' || a.severity === 'high') groupedExtra.high.push(a)
    else if (a.severity === 'medium') groupedExtra.medium.push(a)
    else groupedExtra.info.push(a)
  })
  Object.keys(groupedExtra).forEach(k => {
    groupedExtra[k].sort((a, b) => String(a.course || '').localeCompare(String(b.course || '')))
  })
  return { totalCount: source.length, topThree, extra, groupedExtra }
}

/* ─── Safe-to-skip calculator ────────────────────────────────────── */
function SafeToSkipSection({ data }) {
  const items = data?.items || []
  return (
    <article className="card">
      <header className="card-head">
        <div>
          <h2>Safe-to-skip calculator</h2>
          <p className="muted" style={{ fontSize: 12.5, marginTop: 2 }}>{data?.rule || 'Per-course absence allowance before FX'}</p>
        </div>
      </header>
      {!items.length ? (
        <EmptyState
          icon={<Icons.Calendar size={20} />}
          title="No class-hour data yet"
          text="Sync with SDU to see how many classes you can miss before the 30% FX limit."
        />
      ) : (
        <ul className="mon-skip-list">
          {items.map(c => {
            const tone = LEVEL_TONE[c.level] || 'neutral'
            const showCode = c.code && c.code.trim().toLowerCase() !== (c.name || '').trim().toLowerCase()
            return (
              <li key={c.code || c.name} className="mon-skip-row">
                <div className="mon-skip-head">
                  <b>{c.name}</b>
                  {showCode && <span className="muted">{c.code}</span>}
                  <Pill tone={tone}>
                    {c.fx
                      ? 'Over limit (FX)'
                      : c.remaining_skips === 0
                        ? 'No skips left'
                        : `${c.remaining_skips} skip${c.remaining_skips === 1 ? '' : 's'} left`}
                  </Pill>
                </div>
                <div
                  className="mon-bar"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={c.limit}
                  aria-valuenow={Math.min(c.absent, c.limit)}
                  aria-label={`${c.name}: ${c.absent} of ${c.limit} allowed absences used`}
                >
                  <div className={`mon-bar-fill fill-${tone === 'neutral' ? 'accent' : tone}`} style={{ width: `${Math.min(100, c.used_pct)}%` }} />
                  {c.pending > 0 && (
                    <div
                      className="mon-bar-pending"
                      style={{
                        left: `${Math.min(100, c.used_pct)}%`,
                        width: `${Math.min(100 - Math.min(100, c.used_pct), c.limit ? (c.pending / c.limit) * 100 : 0)}%`,
                      }}
                    />
                  )}
                </div>
                <div className="mon-skip-foot">
                  <span className="tabular">{skipLine(c)}</span>
                  {c.pending > 0 && (
                    <span className="mon-pending-note">{c.pending} “Not submitted” — not counted as absences yet</span>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </article>
  )
}

/* ─── Skip Impact Simulator ──────────────────────────────────────── */
function Slider({ id, label, value, onChange, max = 12 }) {
  return (
    <label className="mon-slider" htmlFor={id}>
      <span>{label}<b>{value}</b></span>
      <input id={id} type="range" min="0" max={max} step="1" value={value} onChange={e => onChange(Number(e.target.value))} />
    </label>
  )
}

const CURVE_HOURS = 30

function SimulationSection({ api, token, courses }) {
  const [lectures, setLectures] = useState(2)
  const [practices, setPractices] = useState(1)
  const [course, setCourse] = useState(courses[0]?.code || '')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    api('/api/simulate', token, {
      method: 'POST',
      body: JSON.stringify({ lectures: 0, practices: 0, course_code: course || null, max_hours: CURVE_HOURS }),
    })
      .then(r => { if (alive) { setData(r); setError('') } })
      .catch(e => { if (alive) setError(e.message) })
    return () => { alive = false }
  }, [api, token, course])

  const hours = skippedHours(lectures, practices, data?.hours_per_class)
  const view = useMemo(() => (data ? simulationView(data.curve, hours) : null), [data, hours])
  const rows = useMemo(() => {
    const all = curveRows(data?.curve)
    const fxAt = all.findIndex(r => r.fx)
    const last = Math.min(all.length - 1, Math.max(10, Math.ceil(hours) + 3, fxAt >= 0 ? fxAt + 3 : 0))
    return all.slice(0, last + 1)
  }, [data, hours])

  const fxStart = rows.find(r => r.fx)?.hours
  const lastHour = rows.at(-1)?.hours ?? 10
  const here = view ? { risk: view.afterRisk, gpa: Math.round(view.afterGpa * 100) / 100 } : null

  return (
    <article className="card">
      <header className="card-head">
        <div>
          <h2>Attendance impact simulator</h2>
          <p className="muted" style={{ fontSize: 12.5, marginTop: 2 }}>Estimate how skipping upcoming lectures or practices changes your risk and GPA</p>
        </div>
      </header>

      <div className="mon-sim-controls">
        <Slider id="sim-lectures" label="Lectures to skip" value={lectures} onChange={setLectures} />
        <Slider id="sim-practices" label="Practices to skip" value={practices} onChange={setPractices} />
        <label className="mon-select">
          <span>Course</span>
          <select className="select select-block" value={course} onChange={e => setCourse(e.target.value)}>
            <option value="">All courses (spread evenly)</option>
            {courses.map(c => (
              <option key={c.code} value={c.code}>
                {c.name}{c.code && c.code !== c.name ? ` · ${c.code}` : ''}
              </option>
            ))}
          </select>
        </label>
      </div>

      {error && <div className="alert-box alert-danger" style={{ marginTop: 14 }}>{error}</div>}
      {data?.course_cost && <p className="mon-cost">{costLine(data.course_cost, !course)}</p>}

      {view && (
        <>
          <div className="mon-sim-result" aria-live="polite">
            <div>
              <small className="muted">Estimated GPA</small>
              <div className="mon-sim-num">
                {(Math.floor(view.afterGpa * 10 + 0.5) / 10).toFixed(1)}
                <span className={`mon-delta ${view.gpaChange <= -0.05 ? 'down' : ''}`}>{signed(view.gpaChange, 1)}</span>
              </div>
              <small className="muted">now {(Math.floor(view.beforeGpa * 10 + 0.5) / 10).toFixed(1)}</small>
            </div>
            <div>
              <small className="muted">Estimated risk</small>
              <div className={`mon-sim-num tone-${riskTone(view.afterRisk)}`}>
                {view.afterRisk}%
                <span className={`mon-delta ${view.riskChange > 0 ? 'down' : ''}`}>{signed(view.riskChange, 0, '%')}</span>
              </div>
              <small className="muted">now {view.beforeRisk}%</small>
            </div>
          </div>

          <p className={`mon-sim-msg ${view.fxCourses.length ? 'bad' : ''}`}>{view.message}</p>

          <div aria-label="Estimated GPA and risk by skipped hours" style={{ marginTop: 8 }}>
            <ResponsiveContainer width="100%" height={240}>
              <ComposedChart data={rows} margin={{ top: 10, right: 12, bottom: 4, left: -8 }}>
                <defs>
                  <linearGradient id="mon-risk-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--danger)" stopOpacity={0.25} />
                    <stop offset="100%" stopColor="var(--danger)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis
                  dataKey="hours"
                  type="number"
                  domain={[0, lastHour]}
                  allowDecimals={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: 'var(--text-muted)' }}
                  label={{ value: 'Skipped class hours', position: 'insideBottom', offset: -2, fontSize: 11, fill: 'var(--text-muted)' }}
                  height={36}
                />
                <YAxis yAxisId="gpa" domain={[0, 4]} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} width={34} />
                <YAxis yAxisId="risk" orientation="right" domain={[0, 100]} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} width={40} unit="%" />
                {fxStart != null && (
                  <ReferenceArea
                    yAxisId="gpa"
                    x1={fxStart}
                    x2={lastHour}
                    fill="var(--danger)"
                    fillOpacity={0.07}
                    label={{ value: 'FX zone', position: 'insideTopRight', fontSize: 11, fill: 'var(--danger)' }}
                  />
                )}
                <Tooltip
                  isAnimationActive={false}
                  labelFormatter={h => `${h} hour(s) missed`}
                  formatter={(v, name) => (name === 'Risk' ? [`${v}%`, 'Risk'] : [Number(v).toFixed(2), 'Estimated GPA'])}
                />
                <ReferenceLine yAxisId="gpa" x={Math.min(hours, lastHour)} stroke="var(--text-muted)" strokeDasharray="4 4" />
                <Area yAxisId="risk" type="monotone" dataKey="risk" name="Risk" stroke="var(--danger)" strokeWidth={2.5} fill="url(#mon-risk-fill)" dot={false} isAnimationActive={false} />
                <Line yAxisId="gpa" type="monotone" dataKey="gpa" name="Estimated GPA" stroke="var(--accent)" strokeWidth={2.5} dot={false} isAnimationActive={false} />
                {here && <ReferenceDot yAxisId="risk" x={Math.min(hours, lastHour)} y={here.risk} r={5} fill="var(--danger)" stroke="var(--surface)" strokeWidth={2} ifOverflow="visible" />}
                {here && <ReferenceDot yAxisId="gpa" x={Math.min(hours, lastHour)} y={here.gpa} r={5} fill="var(--accent)" stroke="var(--surface)" strokeWidth={2} ifOverflow="visible" />}
              </ComposedChart>
            </ResponsiveContainer>
            <div className="mon-legend">
              <span><i style={{ background: 'var(--accent)' }} />Estimated GPA</span>
              <span><i style={{ background: 'var(--danger)' }} />Risk %</span>
            </div>
          </div>
        </>
      )}

      <p className="footnote">Simulations are statistical estimates from synced SDU records and do not guarantee final academic outcomes.</p>
    </article>
  )
}

/* ─── Curator & Email Alert Preferences ──────────────────────────── */
function CuratorSection({ api, token }) {
  const [email, setEmail] = useState('')
  const [saved, setSaved] = useState('')
  const [msg, setMsg] = useState('')

  useEffect(() => {
    api('/api/monitoring/curator', token)
      .then(c => { setEmail(c.email || ''); setSaved(c.email || '') })
      .catch(() => {})
  }, [api, token])

  const save = async e => {
    e.preventDefault()
    setMsg('')
    try {
      if (email.trim()) {
        await api('/api/monitoring/curator', token, { method: 'PUT', body: JSON.stringify({ email: email.trim() }) })
      } else {
        await api('/api/monitoring/curator', token, { method: 'DELETE' })
      }
      setSaved(email.trim())
      setMsg(email.trim() ? 'Curator email saved.' : 'Curator email removed.')
    } catch (err) {
      setMsg(err.message)
    }
  }

  return (
    <article className="card">
      <header className="card-head">
        <h2>Email alerts & curator</h2>
        <span className="muted">Triggers when risk exceeds 50%</span>
      </header>
      <p className="text-sec" style={{ fontSize: 13.5, marginBottom: 14 }}>
        When your estimated academic risk rises above 50%, StudyMate emails you and—if configured below—your faculty curator.
      </p>
      <form className="mon-curator" onSubmit={save}>
        <label htmlFor="curator-email">Curator email (optional)</label>
        <div>
          <input
            id="curator-email"
            className="input"
            type="email"
            placeholder="curator@sdu.edu.kz"
            value={email}
            onChange={e => setEmail(e.target.value)}
          />
          <button type="submit" className="btn-primary" disabled={email.trim() === saved}>Save</button>
        </div>
        {msg && <small className="muted" role="status">{msg}</small>}
      </form>
    </article>
  )
}

/* ─── Main Academic Risk Page V3 ─────────────────────────────────── */
export function AcademicRiskPage({ api, token, sduStatus, onConnect, onSync, syncing, version, initialSection = 'overview' }) {
  const [{ loading, data, error }, reload] = useOverview(api, token, version)
  const [section, setSection] = useState(initialSection)
  const [emailState, setEmailState] = useState({ busy: false, message: '', ok: false })

  useEffect(() => {
    if (initialSection) setSection(initialSection)
  }, [initialSection])

  const sendEmail = async () => {
    setEmailState({ busy: true, message: '', ok: false })
    try {
      const r = await api('/api/monitoring/notify', token, { method: 'POST' })
      const delivered = r.sent ? `Alert sent to ${r.to.join(', ')}.` : ''
      const failed = r.errors?.length ? `Delivery failed for ${r.errors.join(', ')}.` : ''
      setEmailState({
        busy: false,
        ok: r.sent && !failed,
        message: [delivered, failed].filter(Boolean).join(' ') || `Not sent: ${r.reason}`,
      })
    } catch (e) {
      setEmailState({ busy: false, ok: false, message: e.message })
    }
  }

  const sync = async () => {
    await onSync()
    reload()
  }

  if (!sduStatus?.connected && !data?.has_data) {
    return <SduOnboardCard onConnect={onConnect} />
  }
  if (loading) return <PageLoader label="Analyzing your academic risk…" />
  if (error) return <div className="page page-narrow"><div className="alert-box alert-danger">{error}</div></div>

  const risk = data?.risk
  const alerts = data?.alerts || []
  const { totalCount, topThree, extra, groupedExtra } = organizeRiskAlerts(alerts)
  const courses = (data?.safe_to_skip?.items || []).map(c => ({ code: c.code, name: c.name }))
  const trend = (data?.history || []).map((h, i) => ({
    label: (h.recorded_at || h.created_at) ? fmtDay(h.recorded_at || h.created_at) : `Sync ${i + 1}`,
    risk: Math.round(h.risk * 100),
  }))
  const maxImpact = risk ? Math.max(1, ...(risk.reasons || []).map(r => Math.abs(r.impact))) : 1
  const maxHelp = risk ? Math.max(1, ...(risk.helping || []).map(r => Math.abs(r.impact))) : 1
  const tone = risk ? riskTone(risk.risk_percent) : 'neutral'
  const verdictCopy = splitFactorText(risk?.summary || '')

  return (
    <div className="page page-fade">
      {/* 1. Prominent Single-Source Risk Verdict (No Duplication Below) */}
      {risk ? (
        <section className={`risk-verdict tone-bar-${tone}`} aria-label="Current risk status">
          <div className="risk-verdict-score">
            <span className={`risk-verdict-num tone-${tone}`}>{risk.risk_percent}%</span>
            <Pill tone={RISK_TONE[risk.level]}>
              {risk.level[0].toUpperCase() + risk.level.slice(1)} risk{risk.fx ? ' · FX warning' : ''}
            </Pill>
          </div>

          <div className="risk-verdict-body">
            <p>{verdictCopy.main || 'Your academic risk score is computed from synced attendance, grades, and deadlines.'}</p>
            {verdictCopy.note && (
              <span className="muted" style={{ fontSize: 12.5 }}>{verdictCopy.note}</span>
            )}
            <div className="risk-verdict-stats">
              <span>Estimated GPA: <strong>{risk.predicted_gpa.toFixed(2)}</strong> / 4.00</span>
              <span>Priority notices: <strong>{totalCount}</strong></span>
              <span className="muted">
                {lastSyncedLabel(data?.last_synced || sduStatus?.updated_at)}
                {sduStatus?.demo_mode ? ' · demo' : ''}
              </span>
            </div>
          </div>

          <div className="risk-verdict-actions">
            <button type="button" className="btn-ghost btn-sm" onClick={sync} disabled={syncing}>
              <Icons.Refresh size={14} className={syncing ? 'spinning' : ''} />
              {syncing ? 'Syncing…' : 'Refresh'}
            </button>
            <button type="button" className="btn-ghost btn-sm" onClick={sendEmail} disabled={emailState.busy}>
              <Icons.Mail size={14} /> {emailState.busy ? 'Sending…' : 'Email summary'}
            </button>
          </div>
        </section>
      ) : (
        <div className="sheet">
          <EmptyState
            icon={<Icons.Shield size={20} />}
            title="Insufficient synced data for risk estimate"
            text="Sync your SDU attendance and grades so StudyMate can compute explainable risk factors."
            action={<button type="button" className="btn-primary btn-sm" onClick={sync} disabled={syncing}>{syncing ? 'Syncing…' : 'Sync with SDU'}</button>}
          />
        </div>
      )}

      {emailState.message && (
        <div className={`alert-box ${emailState.ok ? 'alert-success' : 'alert-warning'}`} role="status">
          {emailState.message}
        </div>
      )}

      {/* 2. Clean Full-Width Tabs */}
      <div className="tabs-row">
        <Tabs
          label="Academic risk sections"
          value={section}
          onChange={setSection}
          options={[
            { id: 'overview', label: 'Overview', badge: totalCount || null },
            { id: 'skips', label: 'Safe to Skip' },
            { id: 'simulate', label: 'Impact Simulator' },
            { id: 'history', label: 'History & Alerts' },
          ]}
        />
      </div>

      {/* 3. Overview Tab — Balanced Horizontal Flow (Zero Empty Columns) */}
      {section === 'overview' && (
        <div className="page" style={{ gap: 24 }} role="tabpanel">
          {/* Tier 1: Top 3 Recommended Actions + Expandable Remaining Warnings */}
          <section className="section-open">
            <header className="section-head">
              <h2>Top recommended actions</h2>
              <span className="section-head-meta">
                {topThree.length
                  ? totalCount > topThree.length
                    ? `Showing top ${topThree.length} of ${totalCount}`
                    : `${totalCount} active ${totalCount === 1 ? 'notice' : 'notices'}`
                  : 'All clear'}
              </span>
            </header>

            {topThree.length ? (
              <div className={`risk-action-grid ${topThree.length < 3 ? `cols-${topThree.length}` : ''}`}>
                {topThree.map((a, i) => {
                  const sevTone = SEVERITY_TONE[a.severity] || 'neutral'
                  return (
                    <article key={`${a.type}-${a.course}-${i}`} className={`risk-action-card sev-${sevTone}`}>
                      <div className="risk-action-head">
                        <Pill tone={sevTone}>{SEVERITY_LABEL[a.severity] || a.severity}</Pill>
                        {a.course && <code className="course-code">{a.course}</code>}
                      </div>
                      <b>{a.title}</b>
                      <p>{a.detail}</p>
                    </article>
                  )
                })}
              </div>
            ) : (
              <div className="sheet">
                <EmptyState
                  icon={<Icons.CheckCircle size={20} />}
                  title="No immediate alerts"
                  text="Your attendance, deadlines, and grades currently look stable."
                />
              </div>
            )}

            {extra.length > 0 && (
              <details className="disclosure-panel" style={{ marginTop: 14 }}>
                <summary>
                  <span>Additional course warnings & notices ({extra.length})</span>
                  <Icons.ChevronDown size={16} className="disclosure-chevron" />
                </summary>
                <div className="disclosure-body">
                  {(['high', 'medium', 'info']).map(groupKey => {
                    const groupItems = groupedExtra[groupKey]
                    if (!groupItems.length) return null
                    return (
                      <div key={groupKey} className="risk-group-block">
                        <div className="risk-group-title">
                          <span>{GROUP_LABELS[groupKey]}</span>
                          <span className="count-pill">{groupItems.length}</span>
                        </div>
                        <ul className="mon-alerts">
                          {groupItems.map((a, idx) => (
                            <li key={`${a.type}-${a.course}-${idx}`} className={`mon-alert mon-alert-${SEVERITY_TONE[a.severity] || 'neutral'}`}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                <Pill tone={SEVERITY_TONE[a.severity] || 'neutral'}>{SEVERITY_LABEL[a.severity] || a.severity}</Pill>
                                <b>{a.title}</b>
                              </div>
                              <p>{a.detail}</p>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )
                  })}
                </div>
              </details>
            )}
          </section>

          {/* Tier 2: Balanced Equal-Weight Contributing Factors */}
          {risk && (
            <section className="section-open">
              <header className="section-head">
                <h2>Key contributing factors</h2>
                <span className="section-head-meta">Impact on estimated risk percentage</span>
              </header>

              <div className="risk-factors-grid">
                <div className="risk-factors-col">
                  <h3>Increasing risk {risk.reasons?.length ? `(${risk.reasons.length})` : ''}</h3>
                  {risk.reasons?.length > 0 ? (
                    <ul className="mon-reasons">
                      {risk.reasons.map(r => {
                        const parts = splitFactorText(r.text)
                        return (
                          <li key={r.feature}>
                            <span className="risk-factor-text">
                              <span>{parts.main}</span>
                              {parts.note && <small>{parts.note}</small>}
                            </span>
                            <span className="mon-reason-bar"><i style={{ width: `${Math.max(8, (Math.abs(r.impact) / maxImpact) * 100)}%` }} /></span>
                            <b>{r.impact > 0 ? `+${r.impact}` : r.impact} pts</b>
                          </li>
                        )
                      })}
                    </ul>
                  ) : (
                    <p className="muted" style={{ fontSize: 13 }}>No active risk-increasing factors.</p>
                  )}
                </div>

                <div className="risk-factors-col">
                  <h3>Lowering risk {risk.helping?.length ? `(${risk.helping.length})` : ''}</h3>
                  {risk.helping?.length > 0 ? (
                    <ul className="mon-reasons mon-helping">
                      {risk.helping.map(r => {
                        const parts = splitFactorText(r.text)
                        return (
                          <li key={r.feature}>
                            <span className="risk-factor-text">
                              <span>{parts.main}</span>
                              {parts.note && <small>{parts.note}</small>}
                            </span>
                            <span className="mon-reason-bar"><i style={{ width: `${Math.max(8, (Math.abs(r.impact) / maxHelp) * 100)}%` }} /></span>
                            <b>{r.impact} pts</b>
                          </li>
                        )
                      })}
                    </ul>
                  ) : (
                    <p className="muted" style={{ fontSize: 13 }}>No protective factors identified yet.</p>
                  )}
                </div>
              </div>

              <details className="disclosure-quiet" style={{ marginTop: 12 }}>
                <summary>
                  <span>How this risk estimate is calculated</span>
                  <Icons.ChevronDown size={14} className="disclosure-chevron" />
                </summary>
                <div className="disclosure-quiet-body">
                  Factor weights{risk.explainer ? ` (via ${risk.explainer} attribution)` : ''} show how many percentage points each signal adds to or subtracts from your estimated risk.
                  Estimates rely strictly on synced attendance, grades, and deadlines — unrecorded assessments or pending instructor markings may affect accuracy. Model outputs are advisory estimates, not guaranteed outcomes.
                </div>
              </details>
            </section>
          )}
        </div>
      )}

      {section === 'skips' && <div role="tabpanel"><SafeToSkipSection data={data?.safe_to_skip} /></div>}

      {section === 'simulate' && (
        <div role="tabpanel">
          {data?.has_data && courses.length > 0 ? (
            <SimulationSection api={api} token={token} courses={courses} />
          ) : (
            <div className="sheet">
              <EmptyState
                icon={<Icons.Sliders size={20} />}
                title="No class-hour data to simulate"
                text="Sync your SDU attendance hours to run skip-impact simulations."
              />
            </div>
          )}
        </div>
      )}

      {section === 'history' && (
        <section className="split-even" style={{ alignItems: 'stretch' }} role="tabpanel">
          <article className="card">
            <header className="card-head">
              <h2>Risk history & model details</h2>
              {risk?.model_version && <span className="muted tabular">Model {risk.model_version}</span>}
            </header>

            {trend.length >= 2 ? (
              <div style={{ width: '100%', height: 180 }} aria-label="Risk over time">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trend} margin={{ top: 8, right: 16, bottom: 0, left: -16 }}>
                    <CartesianGrid vertical={false} stroke="var(--border)" />
                    <XAxis dataKey="label" stroke="var(--text-muted)" fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis domain={[0, 100]} stroke="var(--text-muted)" fontSize={12} tickLine={false} axisLine={false} unit="%" />
                    <Tooltip formatter={v => [`${v}%`, 'Estimated risk']} />
                    <Line type="monotone" dataKey="risk" stroke="var(--accent)" strokeWidth={2.5} dot={{ r: 3 }} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="muted" style={{ fontSize: 13.5 }}>
                Risk trend over time appears here automatically once multiple SDU sync snapshots are recorded.
              </p>
            )}

            <dl className="kv" style={{ marginTop: 18 }}>
              <div>
                <dt>Model version</dt>
                <dd className="tabular">{risk?.model_version || data?.model?.version || '—'}</dd>
              </div>
              <div>
                <dt>Data source</dt>
                <dd>{formatDataSource(data?.data_source)}</dd>
              </div>
              <div>
                <dt>Limitations</dt>
                <dd className="text-sec" style={{ fontWeight: 400 }}>
                  Estimates rely solely on recorded attendance, grades, and deadlines; unrecorded assessments or excused absences may affect accuracy.
                </dd>
              </div>
            </dl>
          </article>

          <CuratorSection api={api} token={token} />
        </section>
      )}
    </div>
  )
}

/* ─── Difficult Subject Forecast (used in Analytics & Insights) ──── */
export function DifficultForecast({ api, token }) {
  const [rows, setRows] = useState(null)
  useEffect(() => {
    api('/api/monitoring/forecast', token)
      .then(d => setRows(d.items))
      .catch(() => setRows([]))
  }, [api, token])

  if (!rows || !rows.length) return null
  const data = rows.map(r => ({
    name: r.course || r.code,
    current: r.current_score,
    forecast: r.predicted_score,
    low: r.low,
    high: r.high,
  }))
  const forecastable = data.filter(d => d.forecast != null).length

  return (
    <article className="card">
      <header className="card-head">
        <div>
          <h2>Difficult subjects forecast</h2>
          <p className="muted" style={{ fontSize: 12.5, marginTop: 2 }}>
            Lowest current scores first · {forecastable} of {data.length} with syllabus breakdown forecast
          </p>
        </div>
        <div className="mon-legend" style={{ marginTop: 0 }}>
          <span><i style={{ background: 'var(--text-muted)' }} />Current</span>
          {forecastable > 0 && <span><i style={{ background: 'var(--accent)' }} />Forecast final</span>}
        </div>
      </header>
      <div aria-label="Current score and forecast final score for difficult subjects">
        <ResponsiveContainer width="100%" height={Math.max(204, data.length * (forecastable > 0 ? 48 : 38) + 14)}>
          <BarChart data={data} layout="vertical" margin={{ top: 22, right: 44, bottom: 4, left: 8 }} barGap={4}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
            <XAxis type="number" domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
            <YAxis type="category" dataKey="name" width={180} tick={{ fontSize: 12, fill: 'var(--text-secondary)' }} interval={0} axisLine={false} tickLine={false} />
            <ReferenceLine x={60} stroke="var(--danger)" strokeDasharray="4 4" label={{ value: 'Pass 60%', fontSize: 10.5, fill: 'var(--danger)', position: 'top' }} />
            <Tooltip
              formatter={(v, name, item) => (
                name === 'Forecast final' && item.payload.low != null
                  ? [`${v}% (95% range ${item.payload.low}–${item.payload.high}%)`, name]
                  : [`${v}%`, name]
              )}
            />
            <Bar dataKey="current" name="Current score" fill="var(--text-muted)" radius={[0, 4, 4, 0]} barSize={13} isAnimationActive={false}>
              <LabelList dataKey="current" position="right" formatter={v => `${v}%`} fill="var(--text-secondary)" fontSize={11.5} />
            </Bar>
            {forecastable > 0 && (
              <Bar dataKey="forecast" name="Forecast final" radius={[0, 4, 4, 0]} barSize={13} isAnimationActive={false}>
                {data.map((d, i) => (
                  <Cell key={i} fill={d.forecast != null && d.forecast < 60 ? 'var(--danger)' : 'var(--accent)'} />
                ))}
                <LabelList dataKey="forecast" position="right" formatter={v => (v != null ? `${v}%` : '')} fill="var(--accent-text)" fontSize={11.5} />
              </Bar>
            )}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="footnote">
        {forecastable
          ? 'Courses without a blue forecast bar need their syllabus breakdown saved in the What-if Planner (and ≥ 70% graded).'
          : 'Grey bars show current scores. Final forecasts appear once 70% of a course is graded and its assessment breakdown is saved in the What-if Planner.'}
      </p>
    </article>
  )
}

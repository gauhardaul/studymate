import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Area, Bar, BarChart, CartesianGrid, Cell, ComposedChart, LabelList, Line, LineChart,
  ReferenceArea, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import {
  LEVEL_TONE, RISK_TONE, SEVERITY_LABEL, SEVERITY_TONE,
  costLine, curveRows, lastSyncedLabel, riskTone, signed,
  simulationView, skippedHours,
} from '../../monitoring.js'
import { fmtDay } from '../../utils/format.js'
import { Icons } from '../../components/ui/Icons.jsx'
import { EmptyState, KpiBand, KpiCell, PageLoader, Pill, Segmented, Status } from '../../components/ui/Primitives.jsx'
import { SduOnboardCard } from '../auth/SduOnboardCard.jsx'

const SEVERITY_ORDER = { critical: 0, high: 1, medium: 2, low: 3, info: 4 }
const GROUP_LABELS = {
  high: 'High priority',
  medium: 'Watch & moderate',
  info: 'Informational notices',
}

const FACTOR_TITLES = {
  attendance_pressure: 'Absence allowance used',
  max_absence_pct: 'Closest course to 30% FX limit',
  absent_hours: 'Confirmed missed hours',
  pending_hours: 'Unmarked (“Not submitted”) hours',
  avg_grade: 'Overall grade average',
  min_grade: 'Lowest course score',
  grade_trend: 'Semester grade trend',
  missed_deadlines: 'Overdue assignments',
  low_grade_courses: 'Courses below 60% pass mark',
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
  const cleaned = String(text || '')
    .replace(
      /estimated attendance pressure is (\d+)% of the absences allowed before FX/i,
      'Used $1% of your safe absence budget before FX'
    )
    .trim()
  const m = /^(.*?)\s*\(([^()]+)\)\s*\.?$/.exec(cleaned)
  if (!m) return { main: cleaned, note: '' }
  return { main: m[1].trim(), note: m[2].trim() }
}

function cleanVerdictSummary(summary = '') {
  const stripped = String(summary || '')
    .replace(/^your risk is \d+%\s*\([^)]+\)\s*[,:]?\s*/i, '')
    .replace(
      /estimated attendance pressure is (\d+)% of the absences allowed before FX/i,
      'you have used $1% of your safe absence budget before FX'
    )
    .trim()
  if (!stripped) return ''
  return stripped[0].toUpperCase() + stripped.slice(1)
}

function standingHeadline(risk) {
  if (!risk) return 'Academic risk assessment'
  if (risk.fx) return 'FX limit exceeded — contact your instructor now'
  if (risk.risk_percent >= 50) return 'High risk — take action now to protect your GPA & courses'
  if (risk.risk_percent >= 25) return 'Moderate risk — watch absences and upcoming deadlines'
  return 'Safe zone — your attendance and grades look healthy'
}

function riskLevelLabel(level, fx) {
  if (fx) return 'FX danger'
  if (level === 'high') return 'High risk'
  if (level === 'medium') return 'Moderate risk'
  return 'Low risk · Safe'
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

function resolveAlertAction(alert, { openSkips, openSimulator, onSelectTab }) {
  if (alert.type === 'deadlines' && onSelectTab) {
    return {
      hint: 'Check overdue items and ask your instructor about late submission.',
      label: 'Open Tasks & Deadlines',
      onClick: () => onSelectTab('tasks'),
    }
  }
  if (alert.type === 'fx') {
    return {
      hint: 'You reached 30%+ absence. Speak with your instructor or dean’s office immediately.',
      label: 'Review course hours',
      onClick: () => openSkips('risk'),
    }
  }
  if (alert.type === 'close_to_limit') {
    return {
      hint: 'Avoid missing any more classes in this course until term end.',
      label: alert.course ? `Test ${alert.course} in Simulator` : 'Test in Simulator',
      onClick: () => openSimulator(alert.course || ''),
    }
  }
  if (alert.type?.startsWith('pending')) {
    return {
      hint: 'Verify with your teacher that past attended classes are marked present.',
      label: 'Check unmarked hours',
      onClick: () => openSkips('pending'),
    }
  }
  return {
    hint: 'Review your safe absence allowance before missing class.',
    label: 'Check Safe-to-Skip',
    onClick: () => openSkips('all'),
  }
}

/* ─── Safe-to-skip Budget Ledger ─────────────────────────────────── */
function SafeToSkipSection({ data, initialFilter = 'all', onSimulateCourse }) {
  const items = data?.items || []
  const [filter, setFilter] = useState(initialFilter)

  useEffect(() => {
    setFilter(initialFilter || 'all')
  }, [initialFilter])

  const counts = useMemo(() => {
    const danger = items.filter(c => c.fx || c.remaining_skips === 0 || c.level === 'danger').length
    const warn = items.filter(c => !c.fx && c.remaining_skips > 0 && c.level === 'warning').length
    const safe = Math.max(0, items.length - danger - warn)
    const pending = items.filter(c => c.pending > 0).length
    return { danger, warn, safe, atRisk: danger + warn, pending }
  }, [items])

  const filtered = useMemo(() => {
    if (filter === 'risk') return items.filter(c => c.level === 'danger' || c.level === 'warning' || c.fx || c.remaining_skips <= 2)
    if (filter === 'pending') return items.filter(c => c.pending > 0)
    return items
  }, [items, filter])

  if (!items.length) {
    return (
      <div className="sheet">
        <EmptyState
          icon={<Icons.Calendar size={20} />}
          title="No class-hour data yet"
          text="Sync with SDU to see how many hours you can safely miss in each course before the 30% FX limit."
        />
      </div>
    )
  }

  return (
    <div className="page" style={{ gap: 20 }}>
      <KpiBand compact label="Course absence budget summary">
        <KpiCell
          lead
          tone={counts.danger > 0 ? 'danger' : counts.warn > 0 ? 'warning' : 'success'}
          label="Safe courses"
          value={counts.safe}
          unit={`/ ${items.length}`}
          foot={<Status tone="success">3+ hours left before FX</Status>}
        />
        <KpiCell
          label="Watch closely"
          value={counts.warn}
          unit={counts.warn === 1 ? 'course' : 'courses'}
          foot={<Status tone={counts.warn ? 'warning' : 'neutral'}>1–2 hours left or unmarked classes</Status>}
        />
        <KpiCell
          label="Zero skips / FX danger"
          value={counts.danger}
          unit={counts.danger === 1 ? 'course' : 'courses'}
          foot={<Status tone={counts.danger ? 'danger' : 'neutral'}>{counts.danger ? 'Do not miss another class' : 'No courses at FX limit'}</Status>}
        />
      </KpiBand>

      <section className="sheet">
        <div className="risk-ledger-toolbar">
          <div className="risk-ledger-rule">
            <strong>SDU 30% FX Rule:</strong> Missing 30% or more of a course’s total hours triggers an automatic <b>FX</b> fail.
          </div>
          <div className="risk-bar-legend" aria-hidden="true">
            <span><i className="leg-used" />Confirmed absent</span>
            <span><i className="leg-pending" />Unmarked (“Not submitted”)</span>
            <span><i className="leg-free" />Safe hours left</span>
          </div>
        </div>

        {(counts.atRisk > 0 || counts.pending > 0) && (
          <div className="risk-filter-bar">
            <Segmented
              label="Filter courses"
              value={filter}
              onChange={setFilter}
              options={[
                { id: 'all', label: `All courses (${items.length})` },
                ...(counts.atRisk > 0 ? [{ id: 'risk', label: `Near / at limit (${counts.atRisk})` }] : []),
                ...(counts.pending > 0 ? [{ id: 'pending', label: `Has unmarked (${counts.pending})` }] : []),
              ]}
            />
          </div>
        )}

        {filtered.length === 0 ? (
          <EmptyState
            icon={<Icons.CheckCircle size={20} />}
            title="No courses match this filter"
            text="Switch back to All courses to view your full schedule budget."
            action={<button type="button" className="btn-ghost btn-sm" onClick={() => setFilter('all')}>Show all courses</button>}
          />
        ) : (
          <ul className="risk-skip-ledger">
            {filtered.map(c => {
              const tone = LEVEL_TONE[c.level] || 'neutral'
              const showCode = c.code && c.code.trim().toLowerCase() !== (c.name || '').trim().toLowerCase()
              const fillTone = tone === 'neutral' ? 'accent' : tone
              return (
                <li key={c.code || c.name} className="risk-skip-item">
                  <div className="risk-skip-top">
                    <div className="risk-skip-title">
                      <b>{c.name}</b>
                      <div className="risk-skip-sub">
                        {showCode && <code className="course-code">{c.code}</code>}
                        <span>{c.hours}h semester total{c.weekly_hours ? ` · ~${c.weekly_hours}h/week` : ''}</span>
                      </div>
                    </div>

                    <div className="risk-skip-badge-wrap">
                      <Pill tone={c.fx || c.remaining_skips === 0 ? 'danger' : tone}>
                        {c.fx
                          ? 'Over 30% limit (FX)'
                          : c.remaining_skips === 0
                            ? '0 hours left — Do not skip'
                            : `${c.remaining_skips} safe ${c.remaining_skips === 1 ? 'hour' : 'hours'} left`}
                      </Pill>
                    </div>
                  </div>

                  <div
                    className="mon-bar"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={c.limit}
                    aria-valuenow={Math.min(c.absent, c.limit)}
                    aria-label={`${c.name}: ${c.absent} of ${c.limit} allowed absence hours used`}
                  >
                    <div className={`mon-bar-fill fill-${fillTone}`} style={{ width: `${Math.min(100, c.used_pct)}%` }} />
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

                  <div className="risk-skip-metrics">
                    <div className="risk-skip-chips">
                      <span>Missed: <strong className="tabular">{c.absent}h</strong> / {c.limit}h max ({c.absence_pct}%)</span>
                      <span>Safe buffer: <strong className="tabular">{c.remaining_skips}h</strong></span>
                      {c.permitted > 0 && <span>Excused: <strong className="tabular">{c.permitted}h</strong></span>}
                      {c.pending > 0 && (
                        <span className="mon-pending-note">
                          {c.pending}h unmarked — if marked absent, <strong className="tabular">{Math.max(0, c.remaining_if_pending_absent)}h</strong> left
                        </span>
                      )}
                    </div>

                    {onSimulateCourse && c.code && (
                      <button
                        type="button"
                        className="link-btn"
                        onClick={() => onSimulateCourse(c.code)}
                      >
                        Simulate skip <Icons.ArrowRight size={13} />
                      </button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}

/* ─── Guided 3-Step Skip Impact Simulator ────────────────────────── */
function StepperSlider({ id, label, hint, value, onChange, max = 12 }) {
  const dec = () => onChange(Math.max(0, value - 1))
  const inc = () => onChange(Math.min(max, value + 1))

  return (
    <div className="sim-control-box">
      <div className="sim-control-head">
        <div>
          <label htmlFor={id}>{label}</label>
          {hint && <small>{hint}</small>}
        </div>
        <div className="sim-stepper" role="group" aria-label={label}>
          <button
            type="button"
            className="sim-step-btn"
            onClick={dec}
            disabled={value <= 0}
            aria-label={`Decrease ${label.toLowerCase()}`}
          >
            −
          </button>
          <output htmlFor={id} className="sim-step-val tabular">{value}</output>
          <button
            type="button"
            className="sim-step-btn"
            onClick={inc}
            disabled={value >= max}
            aria-label={`Increase ${label.toLowerCase()}`}
          >
            +
          </button>
        </div>
      </div>
      <input
        id={id}
        type="range"
        min="0"
        max={max}
        step="1"
        value={value}
        onChange={e => onChange(Number(e.target.value))}
      />
      <div className="sim-range-labels" aria-hidden="true">
        <span>0</span>
        <span>{Math.round(max / 2)}</span>
        <span>{max}</span>
      </div>
    </div>
  )
}

const CURVE_HOURS = 30

function SimulationSection({ api, token, courses, initialCourse = '' }) {
  const [lectures, setLectures] = useState(1)
  const [practices, setPractices] = useState(0)
  const [course, setCourse] = useState(initialCourse || '')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (initialCourse !== undefined) {
      setCourse(initialCourse)
    }
  }, [initialCourse])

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

  const lecCost = data?.hours_per_class?.lecture ?? 1
  const pracCost = data?.hours_per_class?.practice ?? 1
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

  const applyPreset = (l, p) => {
    setLectures(l)
    setPractices(p)
  }

  const beforeGpaFmt = view ? (Math.floor(view.beforeGpa * 10 + 0.5) / 10).toFixed(1) : '—'
  const afterGpaFmt = view ? (Math.floor(view.afterGpa * 10 + 0.5) / 10).toFixed(1) : '—'

  const verdictTone = !view || hours === 0
    ? 'accent'
    : view.fxCourses.length
      ? 'danger'
      : view.afterRisk >= 50 || view.riskChange >= 10
        ? 'warning'
        : 'success'

  const verdictText = !view
    ? ''
    : hours === 0
      ? `Baseline selected (0 skipped classes): your estimated GPA stays at ${beforeGpaFmt} and academic risk stays at ${view.beforeRisk}%. Pick a preset or add classes above to test a scenario.`
      : view.fxCourses.length
        ? `Danger: skipping ${hours} hour${hours === 1 ? '' : 's'} pushes ${view.fxCourses.join(', ')} to 30%+ absence — automatic FX fail.`
        : view.riskChange >= 10 || view.afterRisk >= 50
          ? `Caution: skipping ${hours} hour${hours === 1 ? '' : 's'} raises your risk to ${view.afterRisk}% (${signed(view.riskChange, 0, '%')}) and shifts GPA to ${afterGpaFmt}.`
          : `Manageable impact: skipping ${hours} hour${hours === 1 ? '' : 's'} keeps you below the 30% FX threshold (GPA ${afterGpaFmt}, risk ${view.afterRisk}%).`

  return (
    <div className="page" style={{ gap: 20 }}>
      <article className="card">
        <header className="card-head">
          <div>
            <h2>What-if Skip Simulator</h2>
            <p className="muted" style={{ fontSize: 13, marginTop: 3 }}>
              Test how missing upcoming lectures or lab/practice sessions affects your GPA, risk score, and 30% FX limit before you skip.
            </p>
          </div>
          <Pill tone="accent">Total selected: {hours} class {hours === 1 ? 'hour' : 'hours'}</Pill>
        </header>

        {/* Step 1: Course */}
        <div className="sim-step-block">
          <div className="sim-step-label">
            <span className="sim-step-num">1</span>
            <b>Choose which course you might miss</b>
          </div>
          <div className="sim-course-row">
            <select
              aria-label="Target course to simulate"
              className="select select-block"
              value={course}
              onChange={e => setCourse(e.target.value)}
            >
              <option value="">All courses (spread skipped hours evenly)</option>
              {courses.map(c => {
                const suffix = c.fx
                  ? ' · Over FX limit'
                  : c.remaining_skips != null
                    ? ` · ${c.remaining_skips}h safe left`
                    : ''
                return (
                  <option key={c.code} value={c.code}>
                    {c.name}{c.code && c.code !== c.name ? ` (${c.code})` : ''}{suffix}
                  </option>
                )
              })}
            </select>
          </div>
          {data?.course_cost && (
            <p className="mon-cost">{costLine(data.course_cost, !course)}</p>
          )}
        </div>

        {/* Step 2: Classes */}
        <div className="sim-step-block">
          <div className="sim-step-head-row">
            <div className="sim-step-label">
              <span className="sim-step-num">2</span>
              <b>Select how many classes to skip</b>
            </div>
            <div className="sim-presets" role="group" aria-label="Quick simulation presets">
              <button
                type="button"
                className={`sim-preset-chip ${lectures === 0 && practices === 0 ? 'active' : ''}`}
                onClick={() => applyPreset(0, 0)}
              >
                Reset (0)
              </button>
              <button
                type="button"
                className={`sim-preset-chip ${lectures === 1 && practices === 0 ? 'active' : ''}`}
                onClick={() => applyPreset(1, 0)}
              >
                1 Lecture
              </button>
              <button
                type="button"
                className={`sim-preset-chip ${lectures === 0 && practices === 1 ? 'active' : ''}`}
                onClick={() => applyPreset(0, 1)}
              >
                1 Practice
              </button>
              <button
                type="button"
                className={`sim-preset-chip ${lectures === 1 && practices === 1 ? 'active' : ''}`}
                onClick={() => applyPreset(1, 1)}
              >
                1 Day (1L + 1P)
              </button>
              <button
                type="button"
                className={`sim-preset-chip ${lectures === 2 && practices === 2 ? 'active' : ''}`}
                onClick={() => applyPreset(2, 2)}
              >
                Full Week (2L + 2P)
              </button>
            </div>
          </div>

          <div className="sim-controls-grid">
            <StepperSlider
              id="sim-lectures"
              label="Lectures to skip"
              hint={`${lecCost} class ${lecCost === 1 ? 'hour' : 'hours'} each`}
              value={lectures}
              onChange={setLectures}
            />
            <StepperSlider
              id="sim-practices"
              label="Practices / Labs to skip"
              hint={`${pracCost} class ${pracCost === 1 ? 'hour' : 'hours'} each`}
              value={practices}
              onChange={setPractices}
            />
          </div>
        </div>

        {error && <div className="alert-box alert-danger" style={{ marginTop: 14 }}>{error}</div>}

        {/* Step 3: Outcome */}
        {view && (
          <div className="sim-step-block">
            <div className="sim-step-label">
              <span className="sim-step-num">3</span>
              <b>Projected impact on your standing</b>
            </div>

            <div className="sim-compare-band" aria-live="polite">
              <div className="sim-compare-cell">
                <span className="kpi-label">Predicted GPA</span>
                <div className="sim-compare-values">
                  <span className="sim-before tabular">{beforeGpaFmt}</span>
                  <Icons.ArrowRight size={14} className="muted" />
                  <strong className="sim-after tabular">{afterGpaFmt}</strong>
                  <span className={`delta ${view.gpaChange <= -0.05 ? 'delta-bad' : 'delta-flat'}`}>
                    {signed(view.gpaChange, 1)}
                  </span>
                </div>
                <small className="muted">Scale 0.0 – 4.0</small>
              </div>

              <div className="sim-compare-cell">
                <span className="kpi-label">Academic Risk</span>
                <div className="sim-compare-values">
                  <span className="sim-before tabular">{view.beforeRisk}%</span>
                  <Icons.ArrowRight size={14} className="muted" />
                  <strong className={`sim-after tabular tone-${riskTone(view.afterRisk)}`}>{view.afterRisk}%</strong>
                  <span className={`delta ${view.riskChange > 0 ? 'delta-bad' : 'delta-flat'}`}>
                    {signed(view.riskChange, 0, '%')}
                  </span>
                </div>
                <small className="muted">50%+ triggers auto-email</small>
              </div>

              <div className="sim-compare-cell">
                <span className="kpi-label">30% FX Limit Check</span>
                <div className="sim-compare-status">
                  <Status tone={view.fxCourses.length ? 'danger' : 'success'}>
                    {view.fxCourses.length ? `FX in ${view.fxCourses.join(', ')}` : 'Within safe limit'}
                  </Status>
                </div>
                <small className="muted">
                  {view.fxCourses.length ? 'Exceeds 30% max absences' : 'Stays below 30% absence cap'}
                </small>
              </div>
            </div>

            <div className={`alert-box alert-${verdictTone}`} style={{ marginTop: 12 }}>
              {verdictTone === 'danger' ? <Icons.AlertTriangle size={16} /> : <Icons.CheckCircle size={16} />}
              <span>{verdictText}</span>
            </div>

            <div className="sim-chart-wrap" aria-label="Estimated GPA and risk by skipped hours">
              <div className="sim-chart-head">
                <b>Projection curve across skipped hours</b>
                <div className="mon-legend" style={{ marginTop: 0 }}>
                  <span><i style={{ background: 'var(--accent)' }} />Predicted GPA (left)</span>
                  <span><i style={{ background: 'var(--danger)' }} />Risk % (right)</span>
                </div>
              </div>
              <ResponsiveContainer width="100%" height={236}>
                <ComposedChart data={rows} margin={{ top: 10, right: 12, bottom: 4, left: -8 }}>
                  <defs>
                    <linearGradient id="mon-risk-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--danger)" stopOpacity={0.22} />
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
                    label={{ value: 'Additional skipped class hours', position: 'insideBottom', offset: -2, fontSize: 11, fill: 'var(--text-muted)' }}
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
                      fillOpacity={0.08}
                      label={{ value: 'FX fail zone (≥30%)', position: 'insideTopRight', fontSize: 11, fill: 'var(--danger)' }}
                    />
                  )}
                  <Tooltip
                    isAnimationActive={false}
                    labelFormatter={h => `${h} skipped hour${h === 1 ? '' : 's'}`}
                    formatter={(v, name) => (name === 'Risk' ? [`${v}%`, 'Academic Risk'] : [Number(v).toFixed(2), 'Predicted GPA'])}
                  />
                  <ReferenceLine yAxisId="gpa" x={Math.min(hours, lastHour)} stroke="var(--text-muted)" strokeDasharray="4 4" />
                  <Area yAxisId="risk" type="monotone" dataKey="risk" name="Risk" stroke="var(--danger)" strokeWidth={2.5} fill="url(#mon-risk-fill)" dot={false} isAnimationActive={false} />
                  <Line yAxisId="gpa" type="monotone" dataKey="gpa" name="Predicted GPA" stroke="var(--accent)" strokeWidth={2.5} dot={false} isAnimationActive={false} />
                  {here && <ReferenceDot yAxisId="risk" x={Math.min(hours, lastHour)} y={here.risk} r={5} fill="var(--danger)" stroke="var(--surface)" strokeWidth={2} ifOverflow="visible" />}
                  {here && <ReferenceDot yAxisId="gpa" x={Math.min(hours, lastHour)} y={here.gpa} r={5} fill="var(--accent)" stroke="var(--surface)" strokeWidth={2} ifOverflow="visible" />}
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        <p className="footnote">Estimates are calculated from synced SDU records and SDU’s 30% FX rule; actual course outcomes also depend on future exams and instructor grading.</p>
      </article>
    </div>
  )
}

/* ─── Curator & Automatic 50% Email Guard ────────────────────────── */
function CuratorSection({ api, token, onSendNow, emailState }) {
  const [email, setEmail] = useState('')
  const [saved, setSaved] = useState('')
  const [msg, setMsg] = useState('')
  const [ok, setOk] = useState(true)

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
      setOk(true)
      setMsg(email.trim() ? 'Advisor / curator email saved.' : 'Advisor / curator email removed.')
    } catch (err) {
      setOk(false)
      setMsg(err.message)
    }
  }

  const clearSaved = async () => {
    setMsg('')
    try {
      await api('/api/monitoring/curator', token, { method: 'DELETE' })
      setEmail('')
      setSaved('')
      setOk(true)
      setMsg('Advisor / curator email removed.')
    } catch (err) {
      setOk(false)
      setMsg(err.message)
    }
  }

  return (
    <article className="card">
      <header className="card-head">
        <div>
          <h2>50% Risk Email Guard</h2>
          <p className="muted" style={{ fontSize: 12.5, marginTop: 2 }}>Automatic early-warning emails when risk crosses 50%</p>
        </div>
        <Pill tone={saved ? 'success' : 'neutral'}>{saved ? 'Advisor CC active' : 'Student only'}</Pill>
      </header>

      <ul className="risk-guard-points">
        <li>
          <Icons.CheckCircle size={15} />
          <span><strong>Student alert:</strong> StudyMate emails you automatically if your risk score reaches 50% or higher.</span>
        </li>
        <li>
          <Icons.Users size={15} />
          <span><strong>Advisor / curator CC (optional):</strong> Add your faculty advisor’s email below to keep them informed automatically.</span>
        </li>
      </ul>

      <form className="mon-curator" onSubmit={save}>
        <label htmlFor="curator-email">Advisor / curator email (optional)</label>
        <div>
          <input
            id="curator-email"
            className="input"
            type="email"
            placeholder="advisor@sdu.edu.kz"
            value={email}
            onChange={e => setEmail(e.target.value)}
          />
          <button type="submit" className="btn-primary" disabled={email.trim() === saved}>Save</button>
          {saved && (
            <button type="button" className="btn-ghost" onClick={clearSaved}>Remove</button>
          )}
        </div>
        {msg && (
          <small className={ok ? 'tone-success' : 'tone-danger'} role="status">
            {msg}
          </small>
        )}
      </form>

      {onSendNow && (
        <div className="risk-guard-foot">
          <span className="muted" style={{ fontSize: 12.5 }}>Want a copy of your current risk summary in your inbox right now?</span>
          <button type="button" className="btn-ghost btn-sm" onClick={onSendNow} disabled={emailState?.busy}>
            <Icons.Mail size={14} /> {emailState?.busy ? 'Sending…' : 'Send summary now'}
          </button>
        </div>
      )}
    </article>
  )
}

/* ─── Main Academic Risk Page ────────────────────────────────────── */
export function AcademicRiskPage({
  api,
  token,
  sduStatus,
  onConnect,
  onSync,
  syncing,
  version,
  initialSection = 'overview',
  onSelectTab,
}) {
  const [{ loading, data, error }, reload] = useOverview(api, token, version)
  const [section, setSection] = useState(initialSection)
  const [skipFilter, setSkipFilter] = useState('all')
  const [simCourse, setSimCourse] = useState('')
  const [emailState, setEmailState] = useState({ busy: false, message: '', ok: false })

  useEffect(() => {
    if (initialSection) setSection(initialSection)
  }, [initialSection])

  const openSkips = useCallback((filter = 'all') => {
    setSkipFilter(filter)
    setSection('skips')
  }, [])

  const openSimulator = useCallback((courseCode = '') => {
    setSimCourse(courseCode)
    setSection('simulate')
  }, [])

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
  const skipItems = data?.safe_to_skip?.items || []
  const courses = skipItems.map(c => ({
    code: c.code,
    name: c.name,
    remaining_skips: c.remaining_skips,
    fx: c.fx,
  }))

  const totalRemainingSkips = data?.safe_to_skip?.total_remaining_skips ?? skipItems.reduce((acc, c) => acc + (c.remaining_skips || 0), 0)
  const fxCount = skipItems.filter(c => c.fx).length
  const coursesAtRisk = skipItems.filter(c => c.fx || c.level === 'danger' || c.level === 'warning').length

  const trend = (data?.history || []).map((h, i) => ({
    label: (h.recorded_at || h.created_at) ? fmtDay(h.recorded_at || h.created_at) : `Sync ${i + 1}`,
    risk: Math.round(h.risk * 100),
  }))
  const maxImpact = risk ? Math.max(1, ...(risk.reasons || []).map(r => Math.abs(r.impact))) : 1
  const maxHelp = risk ? Math.max(1, ...(risk.helping || []).map(r => Math.abs(r.impact))) : 1
  const tone = risk ? riskTone(risk.risk_percent) : 'neutral'
  const cleanSummary = cleanVerdictSummary(risk?.summary || '')
  const verdictCopy = splitFactorText(cleanSummary)
  const syncedText = lastSyncedLabel(data?.last_synced || sduStatus?.updated_at).replace(/^Last synced:\s*/i, '')

  const toolTabs = [
    {
      id: 'overview',
      icon: Icons.Shield,
      label: 'Action Plan',
      desc: 'What needs attention & why',
      badge: totalCount || null,
    },
    {
      id: 'skips',
      icon: Icons.CheckCircle,
      label: 'Safe-to-Skip Limits',
      desc: 'Hours left per course before FX',
      badge: coursesAtRisk || null,
    },
    {
      id: 'simulate',
      icon: Icons.Sliders,
      label: 'Skip Simulator',
      desc: 'Test how skipping changes GPA',
      badge: null,
    },
    {
      id: 'history',
      icon: Icons.TrendingUp,
      label: 'Trend & Auto-Email',
      desc: 'Score history & 50% alerts',
      badge: null,
    },
  ]

  return (
    <div className="page page-fade">
      {/* 1. Executive Risk Verdict + Visual 0-100% Scale + Unified KPI Footer */}
      {risk ? (
        <section className={`risk-hero-sheet tone-bar-${tone}`} aria-label="Current academic risk summary">
          <div className="risk-verdict">
            <div className="risk-verdict-score">
              <span className="risk-eyebrow">Academic risk score</span>
              <div className="risk-score-row">
                <span className={`risk-verdict-num tone-${tone}`}>{risk.risk_percent}%</span>
                <Pill tone={RISK_TONE[risk.level] || 'neutral'}>
                  {riskLevelLabel(risk.level, risk.fx)}
                </Pill>
              </div>

              <div className="risk-scale" aria-label={`Risk gauge at ${risk.risk_percent}% on a 0 to 100% scale`}>
                <div className="risk-scale-track">
                  <span className="seg-safe" />
                  <span className="seg-warn" />
                  <span className="seg-danger" />
                  <i
                    className="risk-scale-pin"
                    style={{ left: `${Math.min(100, Math.max(0, risk.risk_percent))}%` }}
                  />
                </div>
                <div className="risk-scale-ticks" aria-hidden="true">
                  <span>0% Safe</span>
                  <span>25% Watch</span>
                  <span>50%+ High</span>
                </div>
              </div>
            </div>

            <div className="risk-verdict-body">
              <h2 className="risk-verdict-headline">{standingHeadline(risk)}</h2>
              <p>
                {verdictCopy.main || 'Calculated automatically from your synced SDU attendance, course grades, and assignment deadlines.'}
              </p>
              {verdictCopy.note && (
                <span className="muted" style={{ fontSize: 12.5 }}>{verdictCopy.note}</span>
              )}
              <small className="risk-verdict-explain">
                Measures likelihood of an <strong>FX attendance fail (≥ 30% missed)</strong> or finishing a course <strong>below 60%</strong>.
              </small>
            </div>

            <div className="risk-verdict-actions">
              <button type="button" className="btn-ghost btn-sm" onClick={sync} disabled={syncing}>
                <Icons.Refresh size={14} className={syncing ? 'spinning' : ''} />
                {syncing ? 'Syncing…' : 'Refresh SDU'}
              </button>
              <button type="button" className="btn-ghost btn-sm" onClick={sendEmail} disabled={emailState.busy}>
                <Icons.Mail size={14} /> {emailState.busy ? 'Sending…' : 'Email summary'}
              </button>
            </div>
          </div>

          <div className="risk-verdict-kpis">
            <div>
              <span>Predicted GPA</span>
              <strong className="tabular">{risk.predicted_gpa != null ? risk.predicted_gpa.toFixed(2) : '—'} <small>/ 4.00</small></strong>
            </div>
            <div>
              <span>Safe skips remaining</span>
              <strong className="tabular">
                {skipItems.length ? `${totalRemainingSkips} hrs` : '—'}
                {skipItems.length > 0 && <small> across {skipItems.length} courses</small>}
              </strong>
            </div>
            <div>
              <span>Courses near FX</span>
              <strong className={`tabular ${fxCount > 0 ? 'tone-danger' : coursesAtRisk > 0 ? 'tone-warning' : ''}`}>
                {skipItems.length ? `${coursesAtRisk} / ${skipItems.length}` : '—'}
                {skipItems.length > 0 && (
                  <small>{fxCount > 0 ? ` (${fxCount} over limit)` : coursesAtRisk === 0 ? ' (all safe)' : ' (watch)'}</small>
                )}
              </strong>
            </div>
            <div>
              <span>Data freshness</span>
              <strong>
                {syncedText}
                {sduStatus?.demo_mode && <small> · demo</small>}
              </strong>
            </div>
          </div>
        </section>
      ) : (
        <div className="sheet">
          <EmptyState
            icon={<Icons.Shield size={20} />}
            title="Insufficient synced data for risk estimate"
            text="Sync your SDU attendance and grades so StudyMate can compute your risk score and per-course absence limits."
            action={<button type="button" className="btn-primary btn-sm" onClick={sync} disabled={syncing}>{syncing ? 'Syncing…' : 'Sync with SDU'}</button>}
          />
        </div>
      )}

      {emailState.message && (
        <div className={`alert-box ${emailState.ok ? 'alert-success' : 'alert-warning'}`} role="status">
          {emailState.ok ? <Icons.CheckCircle size={16} /> : <Icons.AlertTriangle size={16} />}
          <span>{emailState.message}</span>
        </div>
      )}

      {/* 2. Self-Explanatory 4-Tool Switcher */}
      <nav className="risk-tool-nav" role="tablist" aria-label="Academic risk tools">
        {toolTabs.map(t => {
          const Icon = t.icon
          const active = section === t.id
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`risk-tool-tab ${active ? 'active' : ''}`}
              onClick={() => setSection(t.id)}
            >
              <div className="risk-tool-tab-top">
                <span className="risk-tool-icon"><Icon size={16} /></span>
                <span className="risk-tool-title">{t.label}</span>
                {t.badge != null && t.badge > 0 && <span className="count-pill">{t.badge}</span>}
              </div>
              <small className="risk-tool-desc">{t.desc}</small>
            </button>
          )
        })}
      </nav>

      {/* 3. Tab 1: Action Plan & Score Breakdown */}
      {section === 'overview' && (
        <div className="page" style={{ gap: 24 }} role="tabpanel">
          <section className="section-open">
            <header className="section-head">
              <div>
                <h2>What needs your attention</h2>
              </div>
              <span className="section-head-meta">
                {topThree.length
                  ? totalCount > topThree.length
                    ? `Top ${topThree.length} of ${totalCount} active warnings`
                    : `${totalCount} active ${totalCount === 1 ? 'warning' : 'warnings'}`
                  : 'All courses within safe thresholds'}
              </span>
            </header>

            {topThree.length ? (
              <div className={`risk-action-grid ${topThree.length < 3 ? `cols-${topThree.length}` : ''}`}>
                {topThree.map((a, i) => {
                  const sevTone = SEVERITY_TONE[a.severity] || 'neutral'
                  const cta = resolveAlertAction(a, { openSkips, openSimulator, onSelectTab })
                  return (
                    <article key={`${a.type}-${a.course}-${i}`} className={`risk-action-card sev-${sevTone}`}>
                      <div className="risk-action-head">
                        <Pill tone={sevTone}>{SEVERITY_LABEL[a.severity] || a.severity}</Pill>
                        {a.course && <code className="course-code">{a.course}</code>}
                      </div>
                      <b>{a.title}</b>
                      <p>{a.detail}</p>
                      <div className="risk-action-foot">
                        <small>{cta.hint}</small>
                        <button type="button" className="link-btn" onClick={cta.onClick}>
                          {cta.label} <Icons.ArrowRight size={13} />
                        </button>
                      </div>
                    </article>
                  )
                })}
              </div>
            ) : (
              <div className="sheet">
                <EmptyState
                  icon={<Icons.CheckCircle size={20} />}
                  title="No urgent warnings right now"
                  text="Your attendance, grades, and deadlines look stable. Use Safe-to-Skip Limits or the Skip Simulator before planning any absence."
                  action={
                    <div className="quick-actions-row" style={{ marginTop: 14, justifyContent: 'center' }}>
                      <button type="button" className="btn-ghost btn-sm" onClick={() => openSkips('all')}>
                        Check Safe-to-Skip Limits
                      </button>
                      <button type="button" className="btn-primary btn-sm" onClick={() => openSimulator('')}>
                        Open Skip Simulator
                      </button>
                    </div>
                  }
                />
              </div>
            )}

            {extra.length > 0 && (
              <details className="disclosure-panel" style={{ marginTop: 14 }}>
                <summary>
                  <span>View {extra.length} more course {extra.length === 1 ? 'notice' : 'notices'}</span>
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

          {/* Why your score is X% */}
          {risk && (
            <section className="section-open">
              <header className="section-head">
                <h2>Why your score is {risk.risk_percent}%</h2>
                <span className="section-head-meta">How each signal shifts your risk score up or down</span>
              </header>

              <div className="risk-factors-grid">
                <div className="risk-factors-col">
                  <h3 className="factor-col-head factor-up">
                    <span className="status-dot" style={{ background: 'var(--danger)' }} />
                    Pushing risk up {risk.reasons?.length ? `(${risk.reasons.length})` : ''}
                  </h3>
                  {risk.reasons?.length > 0 ? (
                    <ul className="mon-reasons">
                      {risk.reasons.map(r => {
                        const parts = splitFactorText(r.text)
                        const title = FACTOR_TITLES[r.feature] || r.label || 'Risk factor'
                        const badgeText = r.impact === 0 && r.feature === 'max_absence_pct'
                          ? 'FX rule'
                          : `${r.impact > 0 ? '+' : ''}${Math.round(r.impact * 10) / 10}%`
                        return (
                          <li key={r.feature}>
                            <span className="risk-factor-text">
                              <strong className="risk-factor-name">{title}</strong>
                              <span>{parts.main}</span>
                              {parts.note && <small>{parts.note}</small>}
                            </span>
                            <span className="mon-reason-bar">
                              <i style={{ width: `${Math.max(10, (Math.abs(r.impact || maxImpact) / maxImpact) * 100)}%` }} />
                            </span>
                            <b>{badgeText}</b>
                          </li>
                        )
                      })}
                    </ul>
                  ) : (
                    <p className="muted" style={{ fontSize: 13 }}>Nothing is pushing your risk score up right now.</p>
                  )}
                </div>

                <div className="risk-factors-col">
                  <h3 className="factor-col-head factor-down">
                    <span className="status-dot" style={{ background: 'var(--success)' }} />
                    Keeping you safe {risk.helping?.length ? `(${risk.helping.length})` : ''}
                  </h3>
                  {risk.helping?.length > 0 ? (
                    <ul className="mon-reasons mon-helping">
                      {risk.helping.map(r => {
                        const parts = splitFactorText(r.text)
                        const title = FACTOR_TITLES[r.feature] || r.label || 'Protective factor'
                        const cleanImpact = Math.abs(Math.round(r.impact * 10) / 10)
                        return (
                          <li key={r.feature}>
                            <span className="risk-factor-text">
                              <strong className="risk-factor-name">{title}</strong>
                              <span>{parts.main}</span>
                              {parts.note && <small>{parts.note}</small>}
                            </span>
                            <span className="mon-reason-bar">
                              <i style={{ width: `${Math.max(10, (Math.abs(r.impact) / maxHelp) * 100)}%` }} />
                            </span>
                            <b>−{cleanImpact}%</b>
                          </li>
                        )
                      })}
                    </ul>
                  ) : (
                    <p className="muted" style={{ fontSize: 13 }}>Sync more course grades and attendance to surface protective habits.</p>
                  )}
                </div>
              </div>

              <details className="disclosure-quiet" style={{ marginTop: 12 }}>
                <summary>
                  <span>How this score is calculated</span>
                  <Icons.ChevronDown size={14} className="disclosure-chevron" />
                </summary>
                <div className="disclosure-quiet-body">
                  StudyMate combines SDU’s deterministic <strong>30% absence FX rule</strong> with your current course grades, semester grade trend, and overdue Moodle assignments.
                  Percentage badges show how strongly each factor raises (+) or lowers (−) your estimated risk{risk.explainer ? ` (${risk.explainer} attribution)` : ''}. Unmarked classes or ungraded exams are not final until recorded by your instructor.
                </div>
              </details>
            </section>
          )}
        </div>
      )}

      {/* 4. Tab 2: Safe-to-Skip Limits */}
      {section === 'skips' && (
        <div role="tabpanel">
          <SafeToSkipSection
            data={data?.safe_to_skip}
            initialFilter={skipFilter}
            onSimulateCourse={openSimulator}
          />
        </div>
      )}

      {/* 5. Tab 3: Skip Simulator */}
      {section === 'simulate' && (
        <div role="tabpanel">
          {data?.has_data && courses.length > 0 ? (
            <SimulationSection
              api={api}
              token={token}
              courses={courses}
              initialCourse={simCourse}
            />
          ) : (
            <div className="sheet">
              <EmptyState
                icon={<Icons.Sliders size={20} />}
                title="No class-hour data to simulate"
                text="Sync your SDU attendance hours to run what-if skip simulations."
              />
            </div>
          )}
        </div>
      )}

      {/* 6. Tab 4: Trend & Auto-Email */}
      {section === 'history' && (
        <section className="split-even" style={{ alignItems: 'stretch' }} role="tabpanel">
          <article className="card">
            <header className="card-head">
              <div>
                <h2>Risk score history</h2>
                <p className="muted" style={{ fontSize: 12.5, marginTop: 2 }}>Tracked across SDU sync snapshots</p>
              </div>
              {risk?.model_version && <span className="muted tabular">Model {risk.model_version}</span>}
            </header>

            {trend.length >= 2 ? (
              <div style={{ width: '100%', height: 196 }} aria-label="Risk over time">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trend} margin={{ top: 10, right: 16, bottom: 0, left: -16 }}>
                    <CartesianGrid vertical={false} stroke="var(--border)" />
                    <XAxis dataKey="label" stroke="var(--text-muted)" fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis domain={[0, 100]} stroke="var(--text-muted)" fontSize={12} tickLine={false} axisLine={false} unit="%" />
                    <ReferenceLine y={50} stroke="var(--danger)" strokeDasharray="4 4" label={{ value: '50% email alert', position: 'insideTopRight', fontSize: 10.5, fill: 'var(--danger)' }} />
                    <Tooltip formatter={v => [`${v}%`, 'Academic risk']} />
                    <Line type="monotone" dataKey="risk" stroke="var(--accent)" strokeWidth={2.5} dot={{ r: 3.5 }} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="risk-history-empty">
                <div>
                  <span className="muted" style={{ fontSize: 12 }}>Current baseline</span>
                  <strong className={`tabular tone-${tone}`}>{risk ? `${risk.risk_percent}%` : '—'}</strong>
                </div>
                <p className="muted" style={{ fontSize: 13 }}>
                  Your trend line appears automatically once 2 or more SDU sync snapshots are saved on different days.
                </p>
              </div>
            )}

            <dl className="kv" style={{ marginTop: 18 }}>
              <div>
                <dt>Data source</dt>
                <dd>{formatDataSource(data?.data_source)}</dd>
              </div>
              <div>
                <dt>Model version</dt>
                <dd className="tabular">{risk?.model_version || data?.model?.version || '—'}</dd>
              </div>
              <div>
                <dt>Advisory scope</dt>
                <dd className="text-sec" style={{ fontWeight: 400 }}>
                  Relies on recorded attendance, grades, and deadlines; excused absences or ungraded coursework may change final results.
                </dd>
              </div>
            </dl>
          </article>

          <CuratorSection
            api={api}
            token={token}
            onSendNow={sendEmail}
            emailState={emailState}
          />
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

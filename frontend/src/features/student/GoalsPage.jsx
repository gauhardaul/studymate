import React, { useEffect, useState } from 'react'
import { api } from '../../services/api.js'
import { STATUS_LABEL, STATUS_TONE, checkTarget, progressPct, reachLine, serverFieldErrors, simulateCourse } from '../../goals.js'
import { formatScore } from '../../utils/academics.js'
import { fmtNum, numberOrNull } from '../../utils/format.js'
import { Icons } from '../../components/ui/Icons.jsx'
import { EmptyState, KpiBand, KpiCell, PageLoader, ProgressBar, Status, Tabs } from '../../components/ui/Primitives.jsx'

const GPA_GOAL_RANGE = { min: 1, max: 4, step: 0.01 }
const ATTENDANCE_GOAL_RANGE = { min: 50, max: 100, step: 0.1 }

const DEFAULT_WHATIF_ROWS = [
  { name: 'Midterm', weight: 30, score: '' },
  { name: 'Endterm', weight: 30, score: '' },
  { name: 'Final exam', weight: 40, score: '' },
]

const COURSE_WHATIF_SOURCES = {
  saved: 'Your saved what-if scenario (synced with What-if Planner).',
  sdu: 'Your grades from SDU. Type expected scores for remaining assessments.',
  grades: 'Your recorded grades. Type expected scores for remaining assessments.',
  syllabus: 'Weights from the course syllabus; enter your scores.',
  default: 'SDU provides no breakdown for this course — edit these typical weights to match your syllabus.',
}

export function GoalStatus({ status }) {
  if (!status) return null
  return <Status tone={STATUS_TONE[status] || 'neutral'}>{STATUS_LABEL[status] || status}</Status>
}

function GoalMetric({ label, current, target, status, sub, lead = false, onQuickEdit }) {
  const pct = progressPct(current?.value, target?.value)
  return (
    <KpiCell
      lead={lead}
      label={label}
      value={current?.text ?? '—'}
      unit={target ? `/ ${target.text}` : undefined}
      foot={target ? (
        <>
          {pct != null && <ProgressBar pct={pct} tone={STATUS_TONE[status] === 'neutral' ? 'accent' : (STATUS_TONE[status] || 'accent')} />}
          <span className="metric-note" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 4 }}>
            <GoalStatus status={status} />
            {sub && <span className="muted"> · {sub}</span>}
          </span>
        </>
      ) : (
        <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
          <span className="muted">{sub || 'No target set'}</span>
          {onQuickEdit && (
            <button type="button" className="link-btn" onClick={onQuickEdit}>Set target</button>
          )}
        </span>
      )}
    />
  )
}

function goalForm(goal) {
  return {
    gpa: goal?.target_gpa ?? '',
    attendance: goal?.target_attendance ?? '',
    courses: Object.fromEntries(Object.entries(goal?.course_targets || {}).map(([k, v]) => [k, String(v)])),
  }
}

function TargetFeedback({ id, check, reach, serverError, unit = '%', decimals = 1, onApply }) {
  const impossible = serverError || check.state === 'impossible'
  const suggested = serverError?.suggested ?? check.suggested
  return (
    <div className="goal-feedback" id={id} aria-live="polite">
      {impossible ? (
        <span className="goal-error">
          {serverError?.message || 'Not achievable: this is above the maximum you can still reach.'}
          {suggested != null && (
            <button type="button" className="link-btn" onClick={() => onApply(suggested)}>
              Use {fmtNum(suggested, decimals)}{unit}
            </button>
          )}
        </span>
      ) : check.state === 'invalid' ? (
        <span className="goal-error">Enter a number in the allowed range.</span>
      ) : check.state === 'unverified' && reach?.known && reach.bound_only ? (
        <span className="muted">Within the theoretical maximum; unable to verify goal feasibility yet.</span>
      ) : null}
      <span className="muted">{reachLine(reach, unit, decimals)}</span>
    </div>
  )
}

function CourseWhatIf({ course, token, onOpenFull }) {
  const ev = course.evaluation || {}
  const real = course.breakdown || []
  const weightsLocked = real.length > 0
  const toRows = list => list.map(a => ({
    name: a.name,
    weight: Math.round(Number(a.weight) * (Number(a.weight) <= 1 ? 1000 : 10)) / 10,
    score: a.score ?? '',
  }))
  const [rows, setRows] = useState(null)
  const [source, setSource] = useState(null)
  const [note, setNote] = useState({ text: '', tone: 'success' })
  const [busy, setBusy] = useState(false)

  const load = () => {
    api(`/api/student/grades/whatif/template?course_code=${encodeURIComponent(course.code)}&course=${encodeURIComponent(course.course)}`, token)
      .then(d => {
        const list = toRows(d.components || [])
        const matches = !weightsLocked || (list.length === real.length && list.every((r, i) => r.name === real[i].name))
        if (list.length && matches) { setRows(list); setSource(d.source) } else { setRows(toRows(real)); setSource('sdu') }
      })
      .catch(() => { setRows(weightsLocked ? toRows(real) : DEFAULT_WHATIF_ROWS); setSource(weightsLocked ? 'sdu' : 'default') })
  }

  const update = (i, field, value) => {
    setNote({ text: '' })
    setRows(prev => prev.map((r, j) => (j === i ? { ...r, [field]: value } : r)))
  }

  const useReal = () => {
    setNote({ text: '' })
    setRows(weightsLocked ? toRows(real) : rows.map(r => ({ ...r, score: '' })))
    setSource(weightsLocked ? course.breakdown_source : source)
  }

  const save = async () => {
    setBusy(true)
    try {
      await api('/api/student/grades/whatif/template', token, {
        method: 'PUT',
        body: JSON.stringify({
          course_code: course.code,
          components: rows.map(r => ({ name: r.name.trim(), weight: Number(r.weight) / 100, score: r.score === '' ? null : Number(r.score) })),
        }),
      })
      setSource('saved')
      setNote({ text: 'Saved to your What-if Planner.', tone: 'success' })
    } catch (e) {
      setNote({ text: e.message, tone: 'danger' })
    } finally {
      setBusy(false)
    }
  }

  const sim = rows ? simulateCourse(rows, course.target) : null
  const realScore = name => real.find(a => a.name === name)?.score

  return (
    <details className="goal-details" onToggle={e => { if (e.currentTarget.open && !rows) load() }}>
      <summary>Quick what-if breakdown</summary>
      <div className="goal-math goal-whatif">
        {!rows ? <p className="muted">Loading course breakdown…</p> : (
          <>
            <p className="muted">{COURSE_WHATIF_SOURCES[source] || COURSE_WHATIF_SOURCES.default}</p>
            <div className="whatif-mini-head" aria-hidden="true"><span>Assessment</span><span>Weight</span><span>Score</span></div>
            <ul className="whatif-mini">
              {rows.map((r, i) => {
                const actual = realScore(r.name)
                const isReal = actual != null && String(actual) === String(r.score)
                return (
                  <li key={i}>
                    <span className="whatif-mini-name">{r.name}{isReal && <small className="tag tag-success">graded</small>}</span>
                    {weightsLocked
                      ? <span className="whatif-mini-weight">{fmtNum(r.weight)}%</span>
                      : <input className="input" type="number" min={0} max={100} step={1} value={r.weight} aria-label={`${r.name} weight, %`} onChange={e => update(i, 'weight', e.target.value)} />}
                    <input className="input" type="number" min={0} max={100} step={0.1} value={r.score} placeholder="—" aria-label={`${r.name} score`} onChange={e => update(i, 'score', e.target.value)} />
                  </li>
                )
              })}
            </ul>
            <p className="whatif-mini-result" aria-live="polite">
              {sim.state === 'weights' && <span className="goal-error">Weights add up to {fmtNum(sim.totalWeight)}%, not 100%.</span>}
              {sim.state === 'scores' && <span className="goal-error">Scores must be between 0 and 100.</span>}
              {sim.state === 'total' && (
                <>With these scores: <b>{fmtNum(sim.total)}% · {sim.letter} ({sim.gp.toFixed(2)})</b>
                  {course.target != null && (sim.reaches
                    ? <span className="tone-success"> · reaches your {fmtNum(course.target)}% target</span>
                    : <span className="tone-danger"> · {fmtNum(course.target - sim.total)} below your {fmtNum(course.target)}% target</span>)}
                </>
              )}
              {sim.state === 'partial' && (
                <>So far <b>{fmtNum(sim.earned)} pts</b>, at most <b>{fmtNum(sim.max)}%</b>.
                  {sim.need && (sim.need.possible
                    ? <> You need <b>{fmtNum(sim.need.score)}</b> on {sim.need.name} for {fmtNum(course.target)}%.</>
                    : <span className="tone-danger"> {fmtNum(course.target)}% is out of reach with these scores.</span>)}
                  {!sim.need && ' Fill in every score to see the final grade.'}
                </>
              )}
            </p>
            <div className="whatif-mini-actions">
              <button type="button" className="link-btn" onClick={useReal}>{weightsLocked ? 'Use my real grades' : 'Clear scores'}</button>
              <button type="button" className="link-btn" onClick={save} disabled={busy || sim.state === 'weights' || sim.state === 'scores'}>
                {busy ? 'Saving…' : 'Save scenario'}
              </button>
              <button type="button" className="link-btn" onClick={() => onOpenFull({ code: course.code, course: course.course, score: course.score, target: course.target })}>
                Open in What-if Planner
              </button>
              {note.text && <span className={`tone-${note.tone}`}>{note.text}</span>}
            </div>
            {ev.known && (
              <p className="muted">
                Real grades: {fmtNum(ev.earned)} pts from {ev.completion}% graded; maximum achievable {fmtNum(ev.maximum)}%. Scenarios never alter official grades.
              </p>
            )}
          </>
        )}
      </div>
    </details>
  )
}

function GoalCourseRow({ course, value, onChange, serverError, token, onOpenWhatIf }) {
  const ev = course.evaluation || {}
  const reach = ev.known ? { known: true, max_exact: ev.max_exact, maximum: ev.maximum, final: ev.final } : { known: false, missing: ['assessment weights and grades'] }
  const check = checkTarget(value, reach)
  const invalid = Boolean(serverError) || check.state === 'impossible' || check.state === 'invalid'
  const feedbackId = `goal-course-${course.code}`

  return (
    <li className="goal-course">
      <div className="course-row goal-row">
        <div className="course-main">
          <b>{course.course}</b>
          <span>
            {course.score != null ? `Now ${formatScore(course.score)}` : ev.known ? `${ev.completion}% graded` : 'Not graded yet'}
            {course.target != null && ev.status && <> · <GoalStatus status={ev.status} /></>}
          </span>
        </div>
        <label className="goal-course-input">
          <span className="sr-only">Target for {course.course}, %</span>
          <input
            className={`input${invalid ? ' input-invalid' : ''}`}
            type="number"
            inputMode="decimal"
            min={0}
            max={100}
            step={0.1}
            placeholder="Target %"
            aria-invalid={invalid}
            aria-describedby={feedbackId}
            value={value ?? ''}
            onChange={e => onChange(course.code, e.target.value)}
          />
        </label>
      </div>
      <div className="goal-course-foot">
        {(invalid || value) && (
          <TargetFeedback id={feedbackId} check={check} reach={reach} serverError={serverError} onApply={v => onChange(course.code, String(v))} />
        )}
        {course.target != null && ev.status && ev.status !== 'achieved' && ev.status !== 'unachievable' && ev.message && (
          <p className="goal-required">{ev.message}</p>
        )}
        <CourseWhatIf course={course} token={token} onOpenFull={onOpenWhatIf} />
      </div>
    </li>
  )
}

function AttendanceRecovery({ attendance }) {
  const rows = (attendance.courses || []).filter(c => c.known)
  if (!rows.length) return null
  return (
    <details className="disclosure-panel">
      <summary>
        <span>Attendance recovery calculator ({rows.length} {rows.length === 1 ? 'course' : 'courses'})</span>
        <Icons.ChevronDown size={16} className="disclosure-chevron" />
      </summary>
      <div className="disclosure-body">
        <ul className="goal-math-list" style={{ marginTop: 6 }}>
          {rows.map(c => (
            <li key={c.code || c.course}>
              <span>
                <b style={{ display: 'block', color: 'var(--text-primary)' }}>{c.course}</b>
                <small className="muted">
                  {fmtNum(c.current)}% now · max {fmtNum(c.maximum)}% · {c.remaining} of {c.hours} class hours left
                  {c.limit_buffer >= 0 && c.remaining > 0 ? ` · ${c.limit_buffer} more absences before SDU limit` : ''}
                </small>
              </span>
              <span className="goal-recovery-side">
                {c.target != null && <GoalStatus status={c.status} />}
                {c.target != null && c.status !== 'unachievable' && c.remaining > 0 && (
                  <small className="muted">attend ≥ {c.must_attend} · can miss {c.affordable}</small>
                )}
              </span>
            </li>
          ))}
        </ul>
        <p className="footnote" style={{ marginTop: 10 }}>
          SDU counts absence against every scheduled hour, and excused hours are not absences. &ldquo;Can miss&rdquo; shows how many more hours keep the course at your target.
        </p>
      </div>
    </details>
  )
}

function GpaPlan({ plan, onApply }) {
  if (!plan || !plan.status) return null
  if (plan.status !== 'planned') return plan.status === 'unachievable' ? null : <p className="muted goal-hint">{plan.message}</p>
  const open = plan.courses.filter(c => !c.fixed)
  return (
    <details className="disclosure-quiet">
      <summary>
        <span>Suggested grades to reach {Number(plan.target).toFixed(2)} GPA</span>
        <Icons.ChevronDown size={14} className="disclosure-chevron" />
      </summary>
      <div className="goal-plan" style={{ marginTop: 8 }}>
        <div className="goal-plan-head">
          <b>Recommended minimum grades</b>
          <button type="button" className="link-btn" onClick={() => onApply(open)}>Apply as course targets</button>
        </div>
        <ul className="goal-math-list">
          {plan.courses.map(c => (
            <li key={c.code}>
              <span>{c.course}<small className="muted"> · {fmtNum(c.credits)} ECTS</small></span>
              <b>
                {c.fixed ? `${c.letter} · final` : `${c.letter} · ${fmtNum(c.min_score)}%+`}
                {c.required_average != null && c.required_average !== c.min_score && (
                  <small className="muted"> (avg {fmtNum(c.required_average)}% on remaining)</small>
                )}
              </b>
            </li>
          ))}
        </ul>
        <p className="muted">{plan.message} Higher letters go where they are easiest to reach from existing grades.</p>
      </div>
    </details>
  )
}

export function GoalsPage({ token, onOpenWhatIf }) {
  const [data, setData] = useState(null)
  const [mode, setMode] = useState('track') // 'track' | 'edit'
  const [form, setForm] = useState(() => goalForm(null))
  const [err, setErr] = useState('')
  const [notice, setNotice] = useState('')
  const [serverErrors, setServerErrors] = useState(() => serverFieldErrors(null))
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const [plan, setPlan] = useState(null)

  useEffect(() => {
    api('/api/student/goals?semester=spring-2026', token)
      .then(d => { setData(d); setForm(goalForm(d.goal)) })
      .catch(e => setErr(e.message))
  }, [token])

  useEffect(() => {
    const target = Number(form.gpa)
    if (form.gpa === '' || !Number.isFinite(target) || target < GPA_GOAL_RANGE.min || target > GPA_GOAL_RANGE.max) {
      setPlan(null)
      return undefined
    }
    let cancelled = false
    const timer = setTimeout(() => {
      api(`/api/student/goals/plan?semester=spring-2026&target_gpa=${target}`, token)
        .then(p => { if (!cancelled) setPlan(p) })
        .catch(() => { if (!cancelled) setPlan(null) })
    }, 350)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [form.gpa, token])

  if (err && !data) return <div className="page page-narrow"><div className="alert-box alert-danger">{err}</div></div>
  if (!data) return <PageLoader label="Loading your goals…" />

  const tracking = data.tracking || {}
  const courses = tracking.courses || []
  const gpa = tracking.gpa || {}
  const attendance = tracking.attendance || {}
  const gpaReach = tracking.gpa_options?.cumulative
  const gpaCheck = checkTarget(form.gpa, gpaReach, { min: GPA_GOAL_RANGE.min, max: GPA_GOAL_RANGE.max })
  const attReach = attendance.bound_only
    ? { known: true, bound_only: true, max_exact: attendance.max_exact, maximum: attendance.maximum }
    : { known: attendance.known, max_exact: attendance.max_exact, maximum: attendance.maximum, missing: attendance.missing }
  const attCheck = checkTarget(form.attendance, attReach, { min: ATTENDANCE_GOAL_RANGE.min, max: ATTENDANCE_GOAL_RANGE.max })

  const touched = () => { setSaved(false); setNotice('') }
  const setField = (key, value) => {
    touched()
    setForm(prev => ({ ...prev, [key]: value }))
    if (key === 'gpa') setServerErrors(prev => ({ ...prev, gpa: null }))
    if (key === 'attendance') setServerErrors(prev => ({ ...prev, attendance: null }))
  }
  const setCourse = (code, value) => {
    touched()
    setForm(prev => ({ ...prev, courses: { ...prev.courses, [code]: value } }))
    setServerErrors(prev => ({ ...prev, courses: Object.fromEntries(Object.entries(prev.courses).filter(([k]) => k !== code)) }))
  }

  const tracked = courses.filter(c => c.target != null && c.evaluation?.status)
  const onTarget = tracked.filter(c => ['achieved', 'ahead', 'on_track'].includes(c.evaluation.status)).length
  const blocking = gpaCheck.state === 'impossible' || attCheck.state === 'impossible' || gpaCheck.state === 'invalid' || attCheck.state === 'invalid'

  const save = async e => {
    e.preventDefault()
    setBusy(true); setErr(''); setNotice('')
    const currentCodes = new Set(courses.map(c => c.code))
    const courseTargets = Object.fromEntries(
      Object.entries(form.courses).filter(([k, v]) => v !== '' && currentCodes.has(k)).map(([k, v]) => [k, Number(v)])
    )
    try {
      const d = await api('/api/student/goals?semester=spring-2026', token, {
        method: 'PUT',
        body: JSON.stringify({
          target_gpa: numberOrNull(form.gpa),
          target_attendance: numberOrNull(form.attendance),
          course_targets: courseTargets,
          gpa_basis: 'cumulative',
        }),
      })
      setData(d); setForm(goalForm(d.goal)); setServerErrors(serverFieldErrors(null)); setSaved(true)
    } catch (e2) {
      const detail = e2.body?.detail
      if (e2.status === 422 && detail?.errors) {
        if (detail.goals) setData(detail.goals)
        setServerErrors(serverFieldErrors(detail))
        setNotice(detail.message)
      } else {
        setErr(e2.message)
      }
    } finally {
      setBusy(false)
    }
  }

  const attSub = attendance.target != null && attendance.known
    ? `max ${fmtNum(attendance.maximum)}%`
    : attendance.known === false && attendance.target != null
      ? "can't verify yet"
      : null

  const topAlerts = (tracking.alerts || []).slice(0, 3)
  const topRecs = (tracking.recommendations || []).slice(0, 3)

  return (
    <div className="page page-fade">
      {/* 1. What are my goals & how close am I? */}
      <KpiBand weighted compact label="Goal progress summary">
        <GoalMetric
          lead
          label="Cumulative GPA goal"
          current={gpa.current != null ? { value: gpa.current, text: Number(gpa.current).toFixed(2) } : null}
          target={gpa.target != null ? { value: gpa.target, text: Number(gpa.target).toFixed(2) } : null}
          status={gpa.status}
          sub={gpa.target != null && gpa.known ? `max ${Number(gpa.maximum).toFixed(2)}` : gpa.current == null ? 'No transcript yet' : null}
          onQuickEdit={mode === 'track' ? () => setMode('edit') : null}
        />
        <GoalMetric
          label="Attendance goal"
          current={
            attendance.current != null
              ? { value: attendance.current, text: `${fmtNum(attendance.current)}%` }
              : attendance.official != null
                ? { value: attendance.official, text: `${fmtNum(attendance.official)}%` }
                : null
          }
          target={attendance.target != null ? { value: attendance.target, text: `${fmtNum(attendance.target)}%` } : null}
          status={attendance.status}
          sub={attSub}
          onQuickEdit={mode === 'track' ? () => setMode('edit') : null}
        />
        <KpiCell
          label="Courses on target"
          value={tracked.length ? onTarget : '—'}
          unit={tracked.length ? `/ ${tracked.length}` : undefined}
          foot={
            <span className="muted">
              {tracked.length
                ? `${courses.length - tracked.length} without targets`
                : courses.length
                  ? `${courses.length} courses available to target`
                  : 'No courses this term yet'}
            </span>
          }
        />
      </KpiBand>

      {/* 2. Clean Separation: Overview vs Editing */}
      <div className="tabs-row">
        <Tabs
          label="Goals mode"
          value={mode}
          onChange={setMode}
          options={[
            { id: 'track', label: 'Overview' },
            { id: 'edit', label: 'Edit targets' },
          ]}
        />
        <div className="toolbar-end">
          <button type="button" className="btn-ghost btn-sm" onClick={() => onOpenWhatIf(null)}>
            <Icons.Sliders size={14} /> What-if Planner
          </button>
        </div>
      </div>

      {mode === 'track' ? (
        <div className="page" style={{ gap: 22 }} role="tabpanel">
          {/* What should I do next? (Concise guidance only when present) */}
          {(topAlerts.length > 0 || topRecs.length > 0) && (
            <section className="section-open">
              <header className="section-head">
                <h2>Next steps & pace</h2>
              </header>
              <div className="goals-guidance-grid">
                {topAlerts.map(a => (
                  <div key={a.key} className={`alert-box alert-${a.tone === 'success' ? 'success' : a.tone === 'danger' ? 'danger' : 'warning'}`} style={{ alignItems: 'flex-start' }}>
                    {a.tone === 'success' ? <Icons.CheckCircle size={16} /> : <Icons.AlertTriangle size={16} />}
                    <span><b>{a.title}.</b> {a.detail}</span>
                  </div>
                ))}
              </div>
              {topRecs.length > 0 && (
                <ul className="goal-recs">
                  {topRecs.map(r => <li key={r}>{r}</li>)}
                </ul>
              )}
            </section>
          )}

          {/* Course Targets Ledger */}
          <section className="section-open">
            <header className="section-head">
              <h2>Course targets this term</h2>
              <span className="section-head-meta">{tracked.length} of {courses.length} configured</span>
            </header>

            <div className="sheet">
              {courses.length ? (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Course</th>
                        <th className="col-num">Current</th>
                        <th className="col-num">Target</th>
                        <th>Status</th>
                        <th className="col-num">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {courses.map(c => {
                        const ev = c.evaluation || {}
                        return (
                          <tr key={c.code}>
                            <td>
                              <div className="course-main">
                                <b>{c.course}</b>
                                {ev.message && c.target != null && <span>{ev.message}</span>}
                              </div>
                            </td>
                            <td className="col-num">
                              {c.score != null ? <b>{formatScore(c.score)}</b> : <span className="muted">{ev.known ? `${ev.completion}% graded` : '—'}</span>}
                            </td>
                            <td className="col-num">
                              {c.target != null ? <b>{fmtNum(c.target)}%</b> : <span className="muted">Not set</span>}
                            </td>
                            <td>
                              {c.target != null && ev.status ? (
                                <GoalStatus status={ev.status} />
                              ) : (
                                <span className="muted">—</span>
                              )}
                            </td>
                            <td className="col-num">
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 14 }}>
                                {c.target == null && (
                                  <button type="button" className="link-btn" onClick={() => setMode('edit')}>Set target</button>
                                )}
                                <button
                                  type="button"
                                  className="link-btn"
                                  onClick={() => onOpenWhatIf({ code: c.code, course: c.course, score: c.score, target: c.target })}
                                >
                                  Simulate <Icons.ArrowRight size={13} />
                                </button>
                              </span>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState
                  icon={<Icons.Award size={20} />}
                  title="No courses this term yet"
                  text="Course targets appear once your courses are synced."
                />
              )}
            </div>
          </section>

          {/* Progressive Disclosure for Advanced Attendance Recovery */}
          <AttendanceRecovery attendance={attendance} />
        </div>
      ) : (
        <form className="goals-edit-section" onSubmit={save} noValidate role="tabpanel">
          {/* Step 1: Overall Targets */}
          <article className="card">
            <header className="card-head">
              <div>
                <h2>Overall academic targets</h2>
                <p className="muted" style={{ fontSize: 12.5, marginTop: 2 }}>Set your cumulative GPA and term attendance targets</p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                {saved && <Status tone="success">Saved</Status>}
                <button type="submit" className="btn-primary btn-sm" disabled={busy}>
                  {busy ? 'Saving…' : 'Save goals'}
                </button>
              </div>
            </header>

            <div className="goal-fields">
              <div className="goal-field">
                <label htmlFor="goal-gpa">Target cumulative GPA</label>
                <input
                  id="goal-gpa"
                  className={`input${serverErrors.gpa || gpaCheck.state === 'impossible' || gpaCheck.state === 'invalid' ? ' input-invalid' : ''}`}
                  type="number"
                  inputMode="decimal"
                  placeholder="e.g. 3.50"
                  value={form.gpa}
                  min={GPA_GOAL_RANGE.min}
                  max={GPA_GOAL_RANGE.max}
                  step={GPA_GOAL_RANGE.step}
                  aria-invalid={Boolean(serverErrors.gpa) || gpaCheck.state === 'impossible'}
                  aria-describedby="goal-gpa-feedback"
                  onChange={e => setField('gpa', e.target.value)}
                />
                <TargetFeedback
                  id="goal-gpa-feedback"
                  check={gpaCheck}
                  reach={gpaReach}
                  serverError={serverErrors.gpa}
                  unit=""
                  decimals={2}
                  onApply={v => setField('gpa', Number(v).toFixed(2))}
                />
                <div className="goals-helper-row">
                  <GpaPlan
                    plan={plan}
                    onApply={rows => {
                      touched()
                      setForm(prev => ({
                        ...prev,
                        courses: { ...prev.courses, ...Object.fromEntries(rows.map(r => [r.code, String(r.min_score)])) },
                      }))
                      setServerErrors(prev => ({ ...prev, courses: {} }))
                    }}
                  />
                  {gpa.pace && <p className="muted goal-hint">{gpa.pace}</p>}
                </div>
              </div>

              <div className="goal-field">
                <label htmlFor="goal-attendance">Target attendance, %</label>
                <input
                  id="goal-attendance"
                  className={`input${serverErrors.attendance || attCheck.state === 'impossible' || attCheck.state === 'invalid' ? ' input-invalid' : ''}`}
                  type="number"
                  inputMode="decimal"
                  placeholder="e.g. 90"
                  value={form.attendance}
                  min={ATTENDANCE_GOAL_RANGE.min}
                  max={ATTENDANCE_GOAL_RANGE.max}
                  step={ATTENDANCE_GOAL_RANGE.step}
                  aria-invalid={Boolean(serverErrors.attendance) || attCheck.state === 'impossible'}
                  aria-describedby="goal-attendance-feedback"
                  onChange={e => setField('attendance', e.target.value)}
                />
                <TargetFeedback
                  id="goal-attendance-feedback"
                  check={attCheck}
                  reach={attReach}
                  serverError={serverErrors.attendance}
                  onApply={v => setField('attendance', String(v))}
                />
                {attendance.target != null && attendance.status && attendance.status !== 'unachievable' && attendance.message && attendance.known && (
                  <p className="goal-required">{attendance.message}</p>
                )}
                {attendance.bound_only && (
                  <p className="muted goal-hint">
                    SDU sent only absence percentages without class hours, so lower targets are saved without hour-level verification.
                  </p>
                )}
              </div>
            </div>
          </article>

          {/* Step 2: Course-Specific Targets */}
          <section className="section-open">
            <header className="section-head">
              <h2>Course-specific targets</h2>
              <span className="section-head-meta">Optional percentage target per course</span>
            </header>

            <div className="sheet">
              {courses.length ? (
                <ul className="course-list">
                  {courses.map(c => (
                    <GoalCourseRow
                      key={c.code}
                      course={c}
                      value={form.courses[c.code]}
                      onChange={setCourse}
                      serverError={serverErrors.courses[c.code]}
                      token={token}
                      onOpenWhatIf={onOpenWhatIf}
                    />
                  ))}
                </ul>
              ) : (
                <EmptyState icon={<Icons.Book size={20} />} title="No courses this term yet" text="Course targets appear once your courses are synced." />
              )}
            </div>
          </section>

          {notice && <div className="alert-box alert-warning"><Icons.AlertTriangle size={16} /><span>{notice}</span></div>}
          {err && <div className="alert-box alert-danger">{err}</div>}

          <div className="goal-actions" style={{ marginTop: 4 }}>
            {blocking && <span className="muted" style={{ fontSize: 12.5 }}>Fix the marked target before saving.</span>}
            <button type="button" className="btn-ghost" onClick={() => setMode('track')}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save goals'}</button>
          </div>
        </form>
      )}
    </div>
  )
}

import React, { useEffect, useState } from 'react'
import { api } from '../../services/api.js'
import { fmtDay, fmtMonth, fmtNum } from '../../utils/format.js'
import { Icons } from '../../components/ui/Icons.jsx'
import { KpiBand, KpiCell, PageLoader, Segmented } from '../../components/ui/Primitives.jsx'
import { GoalStatus } from './GoalsPage.jsx'

const SUMMARY_PERIODS = [
  { id: 'week', label: 'This week' },
  { id: 'month', label: 'This month' },
]

function DeltaBadge({ value, unit = '', decimals = 1, good = 'up' }) {
  if (value == null) return null
  if (value === 0) return <span className="delta delta-flat">no change</span>
  const up = value > 0
  const tone = (up && good === 'up') || (!up && good === 'down') ? 'delta-good' : 'delta-bad'
  return <span className={`delta ${tone}`}>{up ? '+' : '−'}{Math.abs(value).toFixed(decimals).replace(/\.0+$/, '')}{unit}</span>
}

function attendanceFoot(a, period) {
  const t = a.this_period || {}
  if (t.status === 'ok') {
    return (
      <span className="metric-note" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 4 }}>
        <span className="muted tabular">{fmtNum(t.attended, 0)} of {fmtNum(t.attended + t.missed, 0)} class hours</span>
        {a.period_change != null && <><DeltaBadge value={a.period_change} unit=" pts" /><span className="muted">vs last {period}</span></>}
      </span>
    )
  }
  if (t.status === 'no_classes') return <span className="muted">No classes recorded this {period}</span>
  if (t.status === 'no_hours') return <span className="muted">SDU sent no class-hour counts</span>
  return <span className="muted">Changes appear after a full {period} of syncs</span>
}

function SummaryList({ title, empty, children, count }) {
  return (
    <section className="section-open">
      <header className="section-head" style={{ marginBottom: 8 }}>
        <h2>{title}</h2>
        {count != null && <span className="count-pill">{count}</span>}
      </header>
      {count ? <ul className="summary-list">{children}</ul> : <p className="muted" style={{ fontSize: 13, padding: '8px 0' }}>{empty}</p>}
    </section>
  )
}

export function ReportsPage({ token, userName }) {
  const [period, setPeriod] = useState('week')
  const [month, setMonth] = useState(null)
  const [data, setData] = useState(null)
  const [err, setErr] = useState('')
  const [mail, setMail] = useState({ busy: false, note: '', tone: 'success' })

  useEffect(() => {
    let cancelled = false
    setData(null); setErr('')
    const q = period === 'month' && month ? `&month=${month}` : ''
    api(`/api/student/summary?period=${period}${q}`, token)
      .then(d => { if (!cancelled) setData(d) })
      .catch(e => { if (!cancelled) setErr(e.message) })
    return () => { cancelled = true }
  }, [token, period, month])

  const emailMe = async () => {
    setMail({ busy: true, note: '', tone: 'success' })
    try {
      const r = await api(`/api/student/summary/email?period=${period}`, token, { method: 'POST' })
      setMail({ busy: false, note: `Sent to ${r.to}`, tone: 'success' })
    } catch (e) {
      setMail({ busy: false, note: e.message, tone: 'danger' })
    }
  }

  const periodWord = period === 'month' ? 'month' : 'week'
  const toolbar = (
    <div className="summary-toolbar no-print">
      <Segmented
        options={SUMMARY_PERIODS}
        value={period}
        onChange={v => { setPeriod(v); setMonth(null) }}
        label="Report period"
      />
      {period === 'month' && data?.archive?.length > 1 && (
        <select
          className="select"
          value={month || data.month || data.archive[0]}
          aria-label="Month archive"
          onChange={e => setMonth(e.target.value === data.archive[0] ? null : e.target.value)}
        >
          {data.archive.map(m => <option key={m} value={m}>{fmtMonth(m)}</option>)}
        </select>
      )}
      <div className="summary-actions">
        {mail.note && <span className={`tone-${mail.tone}`} style={{ fontSize: 12.5 }}>{mail.note}</span>}
        <button type="button" className="btn-ghost btn-sm" onClick={emailMe} disabled={mail.busy || !data}>
          <Icons.Mail size={14} /> {mail.busy ? 'Sending…' : 'Email report'}
        </button>
        {period === 'month' && (
          <button type="button" className="btn-primary btn-sm" onClick={() => window.print()} disabled={!data}>
            <Icons.Download size={14} /> Download PDF
          </button>
        )}
      </div>
    </div>
  )

  if (err) return <div className="page page-fade">{toolbar}<div className="alert-box alert-danger">{err}</div></div>
  if (!data) return <div className="page page-fade">{toolbar}<PageLoader label="Preparing your progress report…" /></div>

  const a = data.attendance
  const t = a.this_period || {}
  const marksCount = data.new_marks.length || data.grade_updates.length
  const deadlines = data.deadlines

  return (
    <div className="page page-fade">
      {toolbar}

      <header className="print-only print-head">
        <h1>StudyMate monthly academic report</h1>
        <p>{userName} · {fmtDay(data.from)} – {fmtDay(data.to)} {new Date(data.to).getFullYear()}</p>
      </header>

      {/* Editorial executive summary banner */}
      <div className="report-lead">
        <p className="summary-headline">
          {data.headline}
          <span className="muted" style={{ fontWeight: 400 }}> · {fmtDay(data.from)} – {fmtDay(data.to)}{data.archived ? ' · archived' : ''}</span>
        </p>
        {!data.has_baseline && (
          <p className="muted" style={{ fontSize: 12.5, marginTop: 6 }}>
            Changes are measured from your SDU syncs; StudyMate began tracking on {fmtDay(data.tracked_since)}, so comparisons fill in as syncs arrive.
          </p>
        )}
      </div>

      {a.below_requirement && (
        <div className="alert-box alert-warning">
          <Icons.AlertTriangle size={16} />
          <span>
            Attendance is below the {fmtNum(a.requirement)}% SDU requirement{t.status === 'ok' ? ` (${fmtNum(t.pct)}% this ${periodWord})` : ''}. Attend remaining classes to stay eligible for exams.
          </span>
        </div>
      )}

      <KpiBand compact label="Period metrics">
        <KpiCell
          label={`Attendance this ${periodWord}`}
          value={t.status === 'ok' ? `${fmtNum(t.pct)}%` : '—'}
          foot={attendanceFoot(a, periodWord)}
        />
        <KpiCell
          label="Overall attendance"
          value={a.current != null ? `${fmtNum(a.current)}%` : '—'}
          foot={
            a.change != null ? (
              <span className="metric-note" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <DeltaBadge value={a.change} unit=" pts" />
                <span className="muted">this {periodWord}</span>
              </span>
            ) : (
              <span className="muted">SDU requirement {fmtNum(a.requirement)}%</span>
            )
          }
        />
        <KpiCell
          label="Cumulative GPA"
          value={data.gpa.current != null ? Number(data.gpa.current).toFixed(2) : '—'}
          foot={
            data.gpa.change != null ? (
              <span className="metric-note" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <DeltaBadge value={data.gpa.change} decimals={2} />
                <span className="muted">this {periodWord}</span>
              </span>
            ) : (
              <span className="muted">{marksCount} new {marksCount === 1 ? 'mark' : 'marks'}</span>
            )
          }
        />
      </KpiBand>

      <div className="split-even summary-grid">
        <SummaryList title="New marks" count={marksCount} empty={`No new marks this ${periodWord}.`}>
          {data.new_marks.length ? data.new_marks.map((m, i) => (
            <li key={i}>
              <span>{m.course}<small className="muted"> · {m.name}{m.weight ? ` (${fmtNum(m.weight * (m.weight <= 1 ? 100 : 1))}%)` : ''}</small></span>
              <b>{fmtNum(m.score)}</b>
            </li>
          )) : data.grade_updates.map((g, i) => (
            <li key={i}><span>{g.detail}</span><small className="muted">{fmtDay(g.at)}</small></li>
          ))}
        </SummaryList>

        <SummaryList
          title={period === 'month' ? 'Deadlines' : 'Deadlines · next 7 days'}
          count={deadlines.available ? deadlines.upcoming.length + (period === 'month' ? deadlines.missed.length : 0) : 0}
          empty={deadlines.available ? 'Nothing due in the next 7 days.' : (deadlines.reason || 'Deadlines are not connected.')}
        >
          {deadlines.upcoming.map(d => (
            <li key={`u${d.id}`}>
              <span>{d.title}<small className="muted"> · {d.course || 'Course'}</small></span>
              <small className="muted">{new Date(d.due_at).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}</small>
            </li>
          ))}
          {period === 'month' && deadlines.missed.map(d => (
            <li key={`m${d.id}`}>
              <span>{d.title}<small className="muted"> · {d.course || 'Course'}</small></span>
              <span className="tone-danger">missed</span>
            </li>
          ))}
        </SummaryList>

        <SummaryList
          title={`Attendance by course · this ${periodWord}`}
          count={t.courses?.length || 0}
          empty={
            t.status === 'no_classes'
              ? `No classes were recorded this ${periodWord}.`
              : t.status === 'ok'
                ? 'No changes.'
                : `Course hours appear once two syncs are a ${periodWord} apart.`
          }
        >
          {(t.courses || []).map(c => (
            <li key={c.course}>
              <span>{c.course}<small className="muted"> · {fmtNum(c.attended, 0)} attended, {fmtNum(c.missed, 0)} missed</small></span>
              <b className={c.pct < a.requirement ? 'tone-danger' : undefined}>{fmtNum(c.pct)}%</b>
            </li>
          ))}
        </SummaryList>

        <SummaryList title="Goals status" count={data.goals.items.length} empty="No goals set yet. Configure targets on the Goals page.">
          {data.goals.items.map(g => (
            <li key={g.goal}><span>{g.goal}</span><GoalStatus status={g.status || 'insufficient_data'} /></li>
          ))}
        </SummaryList>
      </div>

      {period === 'month' && (
        <SummaryList
          title="Milestones this month"
          count={(data.milestones || []).length + data.goals.events.length}
          empty="No milestones recorded this month yet."
        >
          {(data.milestones || []).map((m, i) => <li key={`m${i}`}><span>{m}</span></li>)}
          {data.goals.events.map((g, i) => (
            <li key={`g${i}`}>
              <span><b>{g.title}.</b> {g.detail}</span>
              <small className="muted">{fmtDay(g.at)}</small>
            </li>
          ))}
        </SummaryList>
      )}
    </div>
  )
}

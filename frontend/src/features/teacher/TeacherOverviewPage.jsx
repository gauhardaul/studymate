import React from 'react'
import { initials } from '../../utils/format.js'
import { Icons } from '../../components/ui/Icons.jsx'
import { EmptyState, Metric, Pill, ProgressBar, Status } from '../../components/ui/Primitives.jsx'

export function TeacherOverviewPage({ students, aiMap, pmsConnected, syncingPms, onSyncPms, onSelectStudent, onNavigate }) {
  const atRisk = students.filter(s => s.risk_factors.length > 0)
  const attStudents = students.filter(s => s.attendance != null)
  const avgAtt = attStudents.length
    ? (attStudents.reduce((a, s) => a + s.attendance, 0) / attStudents.length).toFixed(1)
    : null

  const highAtt = attStudents.filter(s => s.attendance >= 85).length
  const midAtt = attStudents.filter(s => s.attendance >= 70 && s.attendance < 85).length
  const lowAtt = attStudents.filter(s => s.attendance < 70).length

  const priority = [...atRisk]
    .sort((a, b) => (b.risk_factors.length - a.risk_factors.length) || ((a.attendance ?? 100) - (b.attendance ?? 100)))
    .slice(0, 6)

  return (
    <div className="page page-fade">
      {/* Strictly 3 primary cohort KPIs */}
      <section className="metric-grid" aria-label="Cohort overview">
        <Metric
          label="Students in scope"
          value={students.length}
          foot={<span className="muted">{new Set(students.map(s => s.cohort).filter(Boolean)).size || 1} active cohort(s)</span>}
        />
        <Metric
          label="Students at risk"
          value={atRisk.length}
          valueClassName={atRisk.length ? 'tone-danger' : 'tone-success'}
          foot={
            <Status tone={atRisk.length ? 'danger' : 'success'}>
              {atRisk.length ? 'Require follow-up' : 'No active risk flags'}
            </Status>
          }
        />
        <Metric
          label="Average attendance"
          value={avgAtt != null ? `${avgAtt}%` : '—'}
          foot={<span className="muted">Across {attStudents.length} tracked students</span>}
        />
      </section>

      <section className="split">
        <article className="card card-flush">
          <header className="group-head">
            <h2>Priority follow-up</h2>
            <button type="button" className="link-btn" onClick={() => onNavigate('at-risk')}>
              View all at risk ({atRisk.length}) <Icons.ArrowRight size={14} />
            </button>
          </header>

          {priority.length ? (
            <ul className="student-list">
              {priority.map(s => {
                const ai = aiMap[s.id]
                return (
                  <li key={s.id}>
                    <button
                      type="button"
                      className="course-row request-row ticket-row"
                      onClick={() => onSelectStudent(s.id, 'overview')}
                    >
                      <span className="student-cell">
                        <span className="avatar avatar-sm">{initials(s.name)}</span>
                        <span className="course-main">
                          <b>{s.name}</b>
                          <span>
                            {s.id} · {s.cohort} · {s.risk_factors[0]?.detail}
                            {s.risk_factors.length > 1 ? ` (+${s.risk_factors.length - 1})` : ''}
                          </span>
                        </span>
                      </span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        {ai && <Pill tone={ai.risk_percent >= 50 ? 'danger' : 'warning'}>{ai.risk_percent}% AI</Pill>}
                        <span className={`att-value tone-${s.attendance != null && s.attendance < 75 ? 'danger' : 'warning'}`}>
                          {s.attendance != null ? `${s.attendance}%` : '—'}
                        </span>
                        <Icons.ChevronRight size={15} color="var(--text-muted)" />
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <EmptyState
              icon={<Icons.CheckCircle size={20} />}
              title="No students flagged at risk"
              text="All students in your scope are currently meeting attendance and grade thresholds."
            />
          )}
        </article>

        <article className="card">
          <header className="card-head">
            <h2>Cohort attendance bands</h2>
            <button type="button" className="link-btn" onClick={() => onNavigate('analytics')}>
              Analytics <Icons.ArrowRight size={14} />
            </button>
          </header>

          <div className="form-stack">
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
                <span>On track (≥ 85%)</span>
                <b className="tabular">{highAtt} students</b>
              </div>
              <ProgressBar pct={attStudents.length ? (highAtt / attStudents.length) * 100 : 0} tone="success" />
            </div>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
                <span>Watch (70% – 84%)</span>
                <b className="tabular">{midAtt} students</b>
              </div>
              <ProgressBar pct={attStudents.length ? (midAtt / attStudents.length) * 100 : 0} tone="warning" />
            </div>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
                <span>Critical (&lt; 70% FX zone)</span>
                <b className="tabular">{lowAtt} students</b>
              </div>
              <ProgressBar pct={attStudents.length ? (lowAtt / attStudents.length) * 100 : 0} tone="danger" />
            </div>
          </div>

          <div className="quick-actions-row" style={{ marginTop: 20, paddingTop: 14, borderTop: '1px solid var(--border)' }}>
            <button type="button" className="btn-ghost btn-sm" onClick={() => onNavigate('students')}>
              <Icons.Users size={14} /> Full student roster
            </button>
            {pmsConnected && (
              <button type="button" className="btn-ghost btn-sm" onClick={onSyncPms} disabled={syncingPms}>
                <Icons.Refresh size={14} className={syncingPms ? 'spinning' : ''} /> {syncingPms ? 'Syncing PMS…' : 'Sync PMS'}
              </button>
            )}
          </div>
        </article>
      </section>
    </div>
  )
}

import React from 'react'
import { initials } from '../../utils/format.js'
import { Icons } from '../../components/ui/Icons.jsx'
import { EmptyState, KpiBand, KpiCell, Pill, ProgressBar, Status } from '../../components/ui/Primitives.jsx'

const cleanSignal = text => String(text || '').replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim()

export function TeacherOverviewPage({ students, aiMap, pmsConnected, syncingPms, onSyncPms, onSelectStudent, onNavigate }) {
  const atRisk = students.filter(s => s.risk_factors.length > 0 || (aiMap[s.id]?.risk_percent ?? 0) >= 50)
  const attStudents = students.filter(s => s.attendance != null)
  const avgAtt = attStudents.length
    ? (attStudents.reduce((a, s) => a + s.attendance, 0) / attStudents.length).toFixed(1)
    : null

  const cohortCount = new Set(students.map(s => s.cohort).filter(Boolean)).size || 1
  const highAtt = attStudents.filter(s => s.attendance >= 85).length
  const midAtt = attStudents.filter(s => s.attendance >= 70 && s.attendance < 85).length
  const lowAtt = attStudents.filter(s => s.attendance < 70).length

  const priority = [...atRisk]
    .sort((a, b) => {
      const aAi = aiMap[a.id]?.risk_percent ?? 0
      const bAi = aiMap[b.id]?.risk_percent ?? 0
      return (b.risk_factors.length - a.risk_factors.length) || (bAi - aAi) || ((a.attendance ?? 100) - (b.attendance ?? 100))
    })
    .slice(0, 6)

  return (
    <div className="page page-fade">
      {/* 1. SDU Campus Faculty Hero */}
      <section className="campus-hero" aria-label="Faculty overview banner">
        <div className="campus-hero-bg" aria-hidden="true" />
        <div className="campus-hero-inner">
          <div className="campus-hero-top">
            <div className="campus-hero-copy">
              <span className="campus-hero-eyebrow">SDU Faculty Workspace · {cohortCount} active cohort{cohortCount === 1 ? '' : 's'}</span>
              <h1 className="campus-hero-title">Class Overview</h1>
              <p className="campus-hero-sub">
                Cohort attendance standing, early risk alerts, and student intervention queue.
              </p>
            </div>
          </div>

          <div className="campus-hero-bar">
            <div className="campus-hero-actions">
              <button type="button" className="hero-chip" onClick={() => onNavigate('students')}>
                <Icons.Users size={14} />
                <span>Full student roster</span>
                <Icons.ArrowRight size={13} />
              </button>
              {pmsConnected && (
                <button type="button" className="hero-chip" onClick={onSyncPms} disabled={syncingPms}>
                  <Icons.Refresh size={14} className={syncingPms ? 'spinning' : ''} />
                  <span>{syncingPms ? 'Syncing PMS…' : 'Sync PMS'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 2. Unified Horizontal Cohort Summary Band */}
      <KpiBand weighted label="Cohort overview">
        <KpiCell
          lead
          tone={atRisk.length ? 'danger' : 'success'}
          label="Students at risk"
          value={atRisk.length}
          unit={`/ ${students.length}`}
          valueClassName={atRisk.length ? 'tone-danger' : 'tone-success'}
          foot={
            <Status tone={atRisk.length ? 'danger' : 'success'}>
              {atRisk.length ? 'Require follow-up' : 'No active risk flags'}
            </Status>
          }
        />
        <KpiCell
          label="Average attendance"
          value={avgAtt != null ? `${avgAtt}%` : '—'}
          foot={<span className="muted">Across {attStudents.length} tracked students</span>}
        />
        <KpiCell
          label="Students in scope"
          value={students.length}
          foot={<span className="muted">{cohortCount} active cohort{cohortCount === 1 ? '' : 's'}</span>}
        />
      </KpiBand>

      {/* 3. Open Asymmetric Split: Priority Queue + Tight-Wrapped Attendance Distribution Rail */}
      <section className="split-wide">
        <div className="section-open">
          <header className="section-head">
            <h2>Priority follow-up</h2>
            <button type="button" className="link-btn" onClick={() => onNavigate('at-risk')}>
              View all at risk ({atRisk.length}) <Icons.ArrowRight size={14} />
            </button>
          </header>

          <div className="sheet">
            {priority.length ? (
              <ul className="student-list">
                {priority.map(s => {
                  const ai = aiMap[s.id]
                  const reason = s.risk_factors[0]?.detail
                    ? `${s.risk_factors[0].detail}${s.risk_factors.length > 1 ? ` (+${s.risk_factors.length - 1})` : ''}`
                    : cleanSignal(ai?.reasons?.[0]?.text) || 'Elevated AI academic risk'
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
                            <span>{s.id} · {s.cohort} · {reason}</span>
                          </span>
                        </span>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          {ai && <Pill tone={ai.risk_percent >= 50 ? 'danger' : 'warning'}>{ai.risk_percent}% AI</Pill>}
                          <span className={`att-value tone-${s.attendance != null && s.attendance < 75 ? 'danger' : s.attendance != null && s.attendance < 85 ? 'warning' : 'success'}`}>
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
          </div>
        </div>

        <section className="section-open" aria-label="Cohort attendance bands">
          <header className="section-head">
            <h2>Attendance bands</h2>
            <button type="button" className="link-btn" onClick={() => onNavigate('analytics')}>
              Analytics <Icons.ArrowRight size={14} />
            </button>
          </header>

          <div className="rail-panel" style={{ width: '100%' }}>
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

            <p className="footnote" style={{ marginTop: 16 }}>
              Students below 70% attendance enter SDU&apos;s FX risk zone for affected courses.
            </p>
          </div>
        </section>
      </section>
    </div>
  )
}

import React from 'react'
import { initials } from '../../utils/format.js'
import { Icons } from '../../components/ui/Icons.jsx'
import { EmptyState, KpiBand, KpiCell, Pill, Status } from '../../components/ui/Primitives.jsx'

export function TeacherAtRiskPage({ students, aiRows, aiMap, onSelectStudent }) {
  const flagged = students
    .filter(s => s.risk_factors.length > 0 || (aiMap[s.id]?.risk_percent ?? 0) >= 50)
    .sort((a, b) => {
      const aAi = aiMap[a.id]?.risk_percent ?? 0
      const bAi = aiMap[b.id]?.risk_percent ?? 0
      return (b.risk_factors.length - a.risk_factors.length) || (bAi - aAi) || ((a.attendance ?? 100) - (b.attendance ?? 100))
    })

  const lowAttCount = flagged.filter(s => s.attendance != null && s.attendance < 75).length
  const highAiCount = aiRows.filter(r => r.risk_percent >= 50).length

  return (
    <div className="page page-fade">
      <KpiBand weighted compact label="At-risk summary">
        <KpiCell
          lead
          tone={flagged.length ? 'danger' : 'success'}
          label="Flagged students"
          value={flagged.length}
          unit={`/ ${students.length}`}
          valueClassName={flagged.length ? 'tone-danger' : 'tone-success'}
          foot={<span className="muted">Students requiring follow-up</span>}
        />
        <KpiCell
          label="Attendance warnings"
          value={lowAttCount}
          foot={<span className="muted">Below 75% overall attendance</span>}
        />
        <KpiCell
          label="High AI risk (≥ 50%)"
          value={aiRows.length ? highAiCount : '—'}
          foot={<span className="muted">{aiRows.length ? `From ${aiRows.length} synced profiles` : 'Requires synced SDU student data'}</span>}
        />
      </KpiBand>

      <section className="section-open">
        <header className="section-head">
          <h2>Prioritized intervention queue</h2>
          <span className="section-head-meta">Ordered by risk severity and attendance</span>
        </header>

        <div className="sheet">
          {flagged.length ? (
            <ul className="student-list">
              {flagged.map(s => {
                const ai = aiMap[s.id]
                return (
                  <li key={s.id} style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                      <div className="student-cell">
                        <span className="avatar avatar-sm">{initials(s.name)}</span>
                        <div className="course-main">
                          <b>{s.name}</b>
                          <span>{s.id} · {s.cohort} · Attendance {s.attendance != null ? `${s.attendance}%` : '—'}</span>
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        {ai && (
                          <Pill tone={ai.risk_percent >= 50 ? 'danger' : 'warning'}>
                            {ai.risk_percent}% AI risk · Est. GPA {ai.predicted_gpa.toFixed(2)}
                          </Pill>
                        )}
                        <button
                          type="button"
                          className="btn-ghost btn-sm"
                          onClick={() => onSelectStudent(s.id, 'overview')}
                        >
                          View profile
                        </button>
                        <button
                          type="button"
                          className="btn-primary btn-sm"
                          onClick={() => onSelectStudent(s.id, 'interventions')}
                        >
                          <Icons.Send size={13} /> Log intervention
                        </button>
                      </div>
                    </div>

                    {s.risk_factors.length > 0 && (
                      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                        {s.risk_factors.map((r, idx) => (
                          <Status key={idx} tone="danger">
                            {r.detail}{r.courses?.length ? ` (${r.courses.join(', ')})` : ''}
                          </Status>
                        ))}
                      </div>
                    )}

                    {ai?.reasons?.length > 0 && (
                      <p className="muted" style={{ fontSize: 12.5 }}>
                        Top AI signal: {String(ai.reasons[0].text || '').replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim()}
                      </p>
                    )}
                  </li>
                )
              })}
            </ul>
          ) : (
            <EmptyState
              icon={<Icons.CheckCircle size={20} />}
              title="No students currently at risk"
              text="No active grade, attendance, or overdue assignment flags in your scope."
            />
          )}
        </div>
      </section>
    </div>
  )
}

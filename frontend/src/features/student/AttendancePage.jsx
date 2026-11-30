import React, { useState } from 'react'
import {
  ABSENCE_LIMIT, ABSENCE_WARN, absenceOf, absenceTone,
  attendanceStanding, attendanceTitle, calcOverallAttendance,
} from '../../utils/academics.js'
import { courseTitle } from '../../utils/format.js'
import { Icons } from '../../components/ui/Icons.jsx'
import { EmptyState, KpiBand, KpiCell, PageLoader, Status } from '../../components/ui/Primitives.jsx'
import { SduOnboardCard } from '../auth/SduOnboardCard.jsx'

export function AttendancePage({ sduData, sduLoading, sduStatus, onConnect, onOpenRisk }) {
  const [expanded, setExpanded] = useState(null)
  const attendanceList = sduData?.attendance || []

  if (!sduStatus?.connected && !attendanceList.length) return <SduOnboardCard onConnect={onConnect} />
  if (sduLoading && !attendanceList.length) return <PageLoader label="Loading attendance…" />

  const list = [...attendanceList].sort((a, b) => absenceOf(b) - absenceOf(a))
  const overall = calcOverallAttendance(list)
  const over = list.filter(a => absenceOf(a) >= ABSENCE_LIMIT).length
  const near = list.filter(a => absenceOf(a) >= ABSENCE_WARN && absenceOf(a) < ABSENCE_LIMIT).length
  const safeCount = list.length - over - near
  const overallStanding = !over && !near && overall >= 85
    ? { tone: 'success', label: 'All courses within limit' }
    : attendanceStanding(overall)
  const meterMax = 40

  return (
    <div className="page page-fade">
      {/* Unified Policy Summary Band */}
      <KpiBand weighted compact label="Attendance summary">
        <KpiCell
          lead
          tone={list.length ? overallStanding.tone : undefined}
          label="Overall attendance"
          value={list.length ? `${overall}%` : '—'}
          valueClassName={list.length ? `tone-${overallStanding.tone}` : ''}
          foot={<Status tone={list.length ? overallStanding.tone : 'neutral'}>{list.length ? overallStanding.label : 'No records yet'}</Status>}
        />
        <KpiCell
          label="Requiring attention"
          value={over + near}
          unit={list.length ? `/ ${list.length} courses` : undefined}
          foot={
            <Status tone={over ? 'danger' : near ? 'warning' : 'success'}>
              {over
                ? `${over} over ${ABSENCE_LIMIT}% FX limit`
                : near
                  ? `${near} approaching ${ABSENCE_LIMIT}% limit`
                  : 'All courses within limit'}
            </Status>
          }
        />
        <KpiCell
          label="Within safe limit"
          value={safeCount}
          unit={list.length ? `/ ${list.length} courses` : undefined}
          foot={<span className="muted">Under {ABSENCE_WARN}% absent · {ABSENCE_LIMIT}% FX limit</span>}
        />
      </KpiBand>

      <section className="section-open">
        <header className="section-head">
          <h2>Attendance by course</h2>
          <span className="section-head-meta">Select any course for attendance margin & breakdown</span>
        </header>

        <div className="sheet">
          {list.length ? (
            <>
            <div className="att-scale-row" aria-hidden="true">
              <span>Course</span>
              <div className="att-scale-axis">
                <span>0%</span>
                <span className="att-scale-limit">{ABSENCE_LIMIT}% FX</span>
                <span>{meterMax}%</span>
              </div>
              <span style={{ textAlign: 'right' }}>Absent</span>
            </div>
            <ul className="att-list">
              {list.map((a, idx) => {
                const abs = absenceOf(a)
                const attPct = Math.max(0, Math.round((100 - abs) * 10) / 10)
                const tone = absenceTone(abs)
                const code = a.lesson || a.course_code || ''
                const schedMatch = sduData?.schedule?.find(s => s.course_code === code || s.course_name?.includes(code))
                const transMatch = sduData?.transcript?.find(t => t.course_code === code)
                const fullName = schedMatch?.course_name || transMatch?.course_name || attendanceTitle(a)
                const cleanName = courseTitle(fullName, code)
                const isOpen = expanded === idx
                const margin = Math.round((ABSENCE_LIMIT - abs) * 10) / 10
                const unmarked = Number(a.unmarked ?? a.not_submitted ?? a.pending ?? 0) || 0
                const confirmedAbs = a.absent_hours ?? a.absent ?? null

                return (
                  <li key={idx}>
                    <button
                      type="button"
                      className="att-row-btn"
                      aria-expanded={isOpen}
                      onClick={() => setExpanded(isOpen ? null : idx)}
                    >
                      <div className="course-main">
                        <b>{cleanName}</b>
                        <span>
                          {code && cleanName !== code ? `${code} · ` : ''}
                          Term {a.term ?? '1'} · {a.year ?? '2026'}
                          {unmarked > 0 ? ` · ${unmarked} unmarked` : ''}
                        </span>
                      </div>
                      <div className="meter" aria-hidden="true">
                        <div className={`meter-fill fill-${tone}`} style={{ width: `${Math.min(100, (abs / meterMax) * 100)}%` }} />
                        <span className="meter-limit" style={{ left: `${(ABSENCE_LIMIT / meterMax) * 100}%` }} />
                      </div>
                      <span className={`att-value tone-${tone}`}>{abs}%</span>
                    </button>

                    {isOpen && (
                      <div className="att-detail-box">
                        <div>
                          <strong className="tabular">{attPct}% attended</strong> ({abs}% confirmed absent
                          {confirmedAbs != null ? ` · ${confirmedAbs}h` : ''}) ·{' '}
                          {margin > 0
                            ? `${margin}% margin remaining before the ${ABSENCE_LIMIT}% FX limit.`
                            : `At or above the ${ABSENCE_LIMIT}% SDU FX threshold.`}
                          {unmarked > 0 && (
                            <span className="tone-warning"> · {unmarked} unmarked record{unmarked === 1 ? '' : 's'} not counted as absences yet.</span>
                          )}
                        </div>
                        {onOpenRisk && (
                          <button type="button" className="link-btn" onClick={onOpenRisk}>
                            Open Safe-to-Skip calculator <Icons.ArrowRight size={14} />
                          </button>
                        )}
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
            </>
          ) : sduData?.error ? (
            <EmptyState
              icon={<Icons.AlertTriangle size={22} />}
              title="SDU connection issue"
              text={sduData.error}
              action={<button type="button" className="btn-primary" onClick={onConnect}>Reconnect SDU Platform</button>}
            />
          ) : (
            <EmptyState
              icon={<Icons.Calendar size={20} />}
              title="No attendance records yet"
              text="SDU has not published absences for this term."
            />
          )}
        </div>
      </section>

      <p className="footnote">
        Attendance is 100% minus absence. Under SDU academic policy, missing more than {ABSENCE_LIMIT}% of a course puts it at risk of an FX grade.
      </p>
    </div>
  )
}

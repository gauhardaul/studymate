import React, { useEffect, useState } from 'react'
import { api } from '../../services/api.js'
import { calcGPA, calcCompletedCredits } from '../../gpa.js'
import { classLocation, classTimes, findNextClass, getDayOrder } from '../../schedule.js'
import { usePastAttendance } from '../../hooks/useSduData.js'
import {
  ABSENCE_LIMIT, ABSENCE_WARN, DEGREE_CREDITS, LOW_GRADE_THRESHOLD,
  absenceOf, absenceTone, attendanceStanding, attendanceTitle,
  calcOverallAttendance, gpaStanding, isFailed, isInProgress, latestSemester,
} from '../../utils/academics.js'
import { DAY_SHORT, courseTitle, dueLabel, lessonType, stripTeacher } from '../../utils/format.js'
import { Icons } from '../../components/ui/Icons.jsx'
import { EmptyState, Metric, ProgressBar, SemesterPicker, SkeletonDashboard, Status } from '../../components/ui/Primitives.jsx'
import { SduOnboardCard } from '../auth/SduOnboardCard.jsx'

/* Overview — Primary goal: "How am I doing academically, what is next, and what requires my attention?"
   Shows strictly essential info: max 3 KPI metrics, next scheduled class + top 3 deadlines, and prioritized warnings. */

export function OverviewPage({
  sduData,
  sduLoading,
  sduStatus,
  onConnect,
  setTab,
  token,
  onOpenCourses,
  syncVersion,
  deadlines,
  onOpenMoodle,
}) {
  const [recommendations, setRecommendations] = useState([])
  const [riskSummary, setRiskSummary] = useState(null)
  const [semester, setSemester] = useState(null)

  const connected = !!sduStatus?.connected
  const latestSem = latestSemester(sduData.transcript || [])
  const termsBack = semester != null && latestSem != null ? Math.max(0, latestSem - semester) : 0
  const pastAttendance = usePastAttendance(token, connected, termsBack)

  useEffect(() => {
    if (!token || !connected) return
    let active = true
    api('/api/student/dashboard?semester=spring-2026', token)
      .then(d => { if (active) setRecommendations(d?.recommendations || []) })
      .catch(() => {})
    api('/api/monitoring/overview', token)
      .then(d => { if (active) setRiskSummary(d?.risk || null) })
      .catch(() => {})
    return () => { active = false }
  }, [token, connected, syncVersion])

  if (!connected) return <SduOnboardCard onConnect={onConnect} />
  if (sduLoading && !sduData.transcript && !sduData.schedule) return <SkeletonDashboard />

  const transcript = sduData.transcript || []
  const attendanceList = sduData.attendance || []
  const currentSemester = latestSemester(transcript)
  const semesters = [...new Set(transcript.map(c => Number(c.semester)).filter(n => n > 0))].sort((a, b) => a - b)
  const selected = semester ?? currentSemester
  const isCurrent = selected === currentSemester
  const semCourses = transcript.filter(c => Number(c.semester) === selected)

  const cumulativeGpa = calcGPA(transcript)
  const semesterGpa = calcGPA(semCourses)
  const showCumulative = isCurrent && semesterGpa == null
  const gpa = showCumulative ? cumulativeGpa : semesterGpa
  const standing = gpaStanding(gpa)

  const shownAttendance = isCurrent ? attendanceList : pastAttendance.list
  const attendance = calcOverallAttendance(shownAttendance)
  const attStanding = attendanceStanding(attendance)
  const pastAttendanceNote = pastAttendance.loading
    ? 'Loading…'
    : pastAttendance.failed
      ? 'Could not load attendance for this semester'
      : `No attendance from SDU for semester ${selected}`

  const totalCredits = calcCompletedCredits(transcript)
  const semCredits = calcCompletedCredits(semCourses)

  const nextInfo = findNextClass(sduData.schedule || [])
  const nextCourse = nextInfo?.course
  const upcomingDeadlines = (deadlines.data?.upcoming || []).slice(0, 3)
  const overdueDeadlines = deadlines.data?.overdue || []
  const moodleIssue = deadlines.data?.moodle_connected && !deadlines.data?.available

  /* Prioritized warnings — concise, actionable, linking directly to the owning destination */
  const attention = [
    ...overdueDeadlines.map(d => ({
      tone: 'danger',
      title: d.title,
      text: `Overdue deadline · ${stripTeacher(d.course || '') || d.type}`,
      tab: 'tasks',
    })),
    ...attendanceList
      .filter(a => absenceOf(a) >= ABSENCE_WARN)
      .sort((a, b) => absenceOf(b) - absenceOf(a))
      .map(a => ({
        tone: absenceTone(absenceOf(a)),
        title: attendanceTitle(a),
        text: absenceOf(a) >= ABSENCE_LIMIT
          ? `${absenceOf(a)}% absent — over the ${ABSENCE_LIMIT}% FX limit`
          : `${absenceOf(a)}% absent — approaching the ${ABSENCE_LIMIT}% limit`,
        tab: 'attendance',
      })),
    ...transcript
      .filter(c => isFailed(c) || (!isInProgress(c) && c.semester != null && c.semester === currentSemester && Number(c.grade_percent ?? c.grade) < LOW_GRADE_THRESHOLD))
      .map(c => ({
        tone: 'danger',
        title: c.course_name,
        text: isFailed(c)
          ? `Not passed · grade ${c.letter_grade || '—'}`
          : `Low grade · ${c.grade_percent ?? c.grade}% (below ${LOW_GRADE_THRESHOLD}%)`,
        tab: 'grades',
      })),
    ...(riskSummary && riskSummary.risk_percent >= 50
      ? [{
          tone: 'warning',
          title: `Elevated academic risk (${riskSummary.risk_percent}%)`,
          text: riskSummary.reasons?.[0]?.text || `Predicted GPA ${riskSummary.predicted_gpa.toFixed(2)} — review prevention steps`,
          tab: 'risk',
        }]
      : []),
    ...recommendations
      .slice(0, 1)
      .map(r => ({ tone: 'accent', title: r.course, text: r.action, tab: 'insights' })),
  ].slice(0, 5)

  return (
    <div className="page page-fade">
      {/* Critical integration warning surfaces only when broken */}
      {moodleIssue && (
        <div className="alert-box alert-warning" role="status">
          <Icons.AlertTriangle size={16} />
          <span>Moodle sync needs attention: {deadlines.data?.reason || 'session expired.'}</span>
          <button type="button" className="link-btn" onClick={onOpenMoodle}>Reconnect Moodle</button>
        </div>
      )}

      {/* 1. Primary Academic Standing (strictly 3 headline metrics) */}
      <section className="overview-stats" aria-label="Academic standing">
        {semesters.length > 1 && (
          <div className="stats-head">
            <SemesterPicker
              value={selected}
              onChange={v => setSemester(Number(v))}
              options={[...semesters].reverse().map(n => ({
                value: n,
                label: `Semester ${n}`,
                hint: n === currentSemester ? 'current' : null,
              }))}
            />
            <button type="button" className="link-btn" onClick={() => onOpenCourses(selected)}>
              View {semCourses.length} {semCourses.length === 1 ? 'course' : 'courses'} <Icons.ArrowRight size={14} />
            </button>
          </div>
        )}

        <div className="metric-grid">
          <Metric
            label={showCumulative ? 'Cumulative GPA' : `Semester ${selected} GPA`}
            value={gpa != null ? gpa.toFixed(2) : '—'}
            unit="/ 4.00"
            foot={
              <Status tone={standing.tone}>
                {showCumulative
                  ? standing.label
                  : `Cumulative ${cumulativeGpa != null ? cumulativeGpa.toFixed(2) : '—'}`}
              </Status>
            }
          />
          <Metric
            label="Attendance"
            value={shownAttendance.length ? `${attendance}%` : '—'}
            foot={
              isCurrent || shownAttendance.length ? (
                <Status tone={shownAttendance.length ? attStanding.tone : 'neutral'}>
                  {shownAttendance.length ? attStanding.label : 'No data yet'}
                </Status>
              ) : (
                <span className="muted">{pastAttendanceNote}</span>
              )
            }
          />
          <Metric
            label="Credits earned"
            value={totalCredits}
            unit={`/ ${DEGREE_CREDITS} ECTS`}
            foot={
              <>
                <ProgressBar pct={Math.min(100, (totalCredits / DEGREE_CREDITS) * 100)} label="Degree credit progress" />
                {!isCurrent && <span className="muted metric-note">{semCredits} ECTS in semester {selected}</span>}
              </>
            }
          />
        </div>
      </section>

      {/* 2. Next Activity + Prioritized Academic Attention */}
      <section className="split-even split-stretch">
        <article className="card card-fill">
          <header className="card-head">
            <h2>Coming up</h2>
            <button type="button" className="link-btn" onClick={() => setTab('schedule')}>
              Full schedule <Icons.ArrowRight size={14} />
            </button>
          </header>

          {nextCourse ? (
            <div className="up-next">
              <div className="up-next-time">
                <span>{nextInfo.isToday ? 'Today' : DAY_SHORT[getDayOrder(nextCourse)] || 'Next'}</span>
                <b>{classTimes(nextCourse)[0] || '—'}</b>
              </div>
              <div className="course-main">
                <b>{courseTitle(nextCourse.course_name, nextCourse.course_code)}</b>
                <span>{[nextCourse.course_code, classLocation(nextCourse), lessonType(nextCourse.lesson_type)].filter(Boolean).join(' · ')}</span>
              </div>
            </div>
          ) : (
            <p className="muted up-empty">
              {sduData.scheduleIssue && !sduData.schedule?.length
                ? "Couldn't load your schedule from SDU."
                : 'No upcoming classes scheduled.'}
            </p>
          )}

          <div className="up-section">
            <div className="up-head">
              <span className="up-label">Upcoming deadlines</span>
              <button type="button" className="link-btn" onClick={() => setTab('tasks')}>
                Tasks & Deadlines <Icons.ArrowRight size={14} />
              </button>
            </div>

            {deadlines.err || (deadlines.data && !deadlines.data.available) ? (
              <p className="muted up-empty">
                {deadlines.err || (deadlines.data?.moodle_connected ? deadlines.data.reason : 'Moodle is not connected.')}{' '}
                <button type="button" className="link-btn" onClick={onOpenMoodle}>
                  {deadlines.data?.moodle_connected ? 'Reconnect' : 'Connect Moodle'}
                </button>
              </p>
            ) : !deadlines.data ? (
              <div className="skeleton" style={{ height: 40, marginTop: 8 }} />
            ) : !upcomingDeadlines.length ? (
              <p className="muted up-empty">Nothing due in the next 7 days.</p>
            ) : (
              <ul className="deadline-list">
                {upcomingDeadlines.map(d => (
                  <li key={d.id} className="deadline">
                    <span className="deadline-dot" />
                    <div className="course-main">
                      <b>{d.title}</b>
                      <span>{d.course ? stripTeacher(d.course) : d.type}</span>
                    </div>
                    <span className="deadline-when">{dueLabel(d.due_at)}</span>
                  </li>
                ))}
              </ul>
            )}

            {overdueDeadlines.length > 0 && (
              <p className="up-overdue">
                <button type="button" className="link-btn" onClick={() => setTab('tasks')}>
                  <Status tone="danger">{overdueDeadlines.length} overdue, not submitted</Status>
                </button>
              </p>
            )}
          </div>
        </article>

        <article className="card card-fill">
          <header className="card-head">
            <h2>Needs attention</h2>
            {attention.length > 0 && <span className="count-pill">{attention.length}</span>}
          </header>

          {attention.length ? (
            <ul className="attention-list">
              {attention.map((item, i) => (
                <li key={i}>
                  <button type="button" className="attention-item" onClick={() => setTab(item.tab)}>
                    <span className={`dot dot-${item.tone}`} />
                    <span className="attention-text">
                      <b>{item.title}</b>
                      <span>{item.text}</span>
                    </span>
                    <Icons.ChevronRight size={16} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={<Icons.CheckCircle size={20} />}
              title="All clear"
              text="No absence, grade, or deadline warnings right now."
            />
          )}
        </article>
      </section>

      {/* 3. Contextual Quick Actions — quiet shortcuts to dedicated tools */}
      <section className="quick-actions-row" aria-label="Quick actions">
        <button type="button" className="btn-ghost btn-sm" onClick={() => setTab('risk')}>
          <Icons.Shield size={15} /> Academic Risk
        </button>
        <button type="button" className="btn-ghost btn-sm" onClick={() => setTab('what-if')}>
          <Icons.Sliders size={15} /> What-if Planner
        </button>
        <button type="button" className="btn-ghost btn-sm" onClick={() => setTab('focus')}>
          <Icons.Clock size={15} /> Start Focus Session
        </button>
        <button type="button" className="btn-ghost btn-sm" onClick={() => setTab('reports')}>
          <Icons.FileText size={15} /> Progress Reports
        </button>
      </section>
    </div>
  )
}

import React from 'react'
import { CartesianGrid, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from 'recharts'
import { EmptyState, KpiBand, KpiCell, ProgressBar } from '../../components/ui/Primitives.jsx'
import { Icons } from '../../components/ui/Icons.jsx'

function ScatterTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const pt = payload[0].payload
  return (
    <div className="chart-tip">
      <b>{pt.name || pt.student_id || 'Student'}</b>
      <span className="tabular">Attendance: {pt.attendance}%</span>
      <span className="tabular">Average grade: {pt.average_grade}%</span>
    </div>
  )
}

export function TeacherAnalyticsPage({ students, analytics }) {
  const points = analytics?.points || []
  const attStudents = students.filter(s => s.attendance != null)
  const avgAtt = attStudents.length
    ? (attStudents.reduce((sum, s) => sum + s.attendance, 0) / attStudents.length).toFixed(1)
    : '—'
  const avgGrade = points.length
    ? (points.reduce((sum, p) => sum + Number(p.average_grade || 0), 0) / points.length).toFixed(1)
    : '—'

  const bands = [
    { label: 'On track (≥ 85% attendance)', count: attStudents.filter(s => s.attendance >= 85).length, tone: 'success' },
    { label: 'Watch (70% – 84% attendance)', count: attStudents.filter(s => s.attendance >= 70 && s.attendance < 85).length, tone: 'warning' },
    { label: 'At risk (< 70% attendance)', count: attStudents.filter(s => s.attendance < 70).length, tone: 'danger' },
  ]

  return (
    <div className="page page-fade">
      <KpiBand weighted compact label="Cohort analytics metrics">
        <KpiCell
          lead
          label="Attendance–grade correlation"
          value={analytics?.correlation != null ? `r = ${analytics.correlation}` : '—'}
          foot={<span className="muted">Pearson correlation across scoped students</span>}
        />
        <KpiCell
          label="Cohort avg. attendance"
          value={avgAtt === '—' ? '—' : `${avgAtt}%`}
          foot={<span className="muted">{attStudents.length} students with attendance data</span>}
        />
        <KpiCell
          label="Cohort avg. grade"
          value={avgGrade === '—' ? '—' : `${avgGrade}%`}
          foot={<span className="muted">{points.length} students with graded coursework</span>}
        />
      </KpiBand>

      <section className="split-wide" style={{ alignItems: 'stretch' }}>
        <article className="card">
          <header className="card-head">
            <div>
              <h2>Attendance vs. average grade</h2>
              <p className="muted" style={{ fontSize: 12.5, marginTop: 2 }}>Each point represents one student in your scope</p>
            </div>
            <span className="muted tabular">r = {analytics?.correlation != null ? analytics.correlation : '—'}</span>
          </header>

          {points.length ? (
            <div style={{ width: '100%', height: 280 }}>
              <ResponsiveContainer width="100%" height={280}>
                <ScatterChart margin={{ top: 18, right: 18, left: -12, bottom: 16 }}>
                  <CartesianGrid stroke="var(--border)" />
                  <XAxis
                    type="number"
                    dataKey="attendance"
                    name="Attendance"
                    unit="%"
                    domain={[50, 100]}
                    ticks={[50, 60, 70, 80, 90, 100]}
                    tick={{ fontSize: 11, fill: 'var(--text-muted)' }}
                    axisLine={false}
                    tickLine={false}
                    label={{ value: 'Attendance (%)', position: 'insideBottom', offset: -10, fontSize: 11, fill: 'var(--text-muted)' }}
                  />
                  <YAxis
                    type="number"
                    dataKey="average_grade"
                    name="Grade"
                    unit="%"
                    domain={[40, 100]}
                    ticks={[40, 55, 70, 85, 100]}
                    tick={{ fontSize: 11, fill: 'var(--text-muted)' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <ReferenceLine x={70} stroke="var(--danger)" strokeDasharray="4 4" label={{ value: '70% FX', position: 'top', fill: 'var(--danger)', fontSize: 10.5 }} />
                  <ReferenceLine y={60} stroke="var(--warning)" strokeDasharray="4 4" label={{ value: '60% pass', position: 'insideBottomRight', fill: 'var(--warning)', fontSize: 10.5 }} />
                  <Tooltip content={<ScatterTooltip />} cursor={{ strokeDasharray: '3 3' }} />
                  <Scatter data={points} fill="var(--accent)" isAnimationActive={false} />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              icon={<Icons.Chart size={20} />}
              title="Not enough cohort data yet"
              text="Students need both attendance and graded coursework to appear on this chart."
            />
          )}

          {analytics?.note && <p className="footnote">{analytics.note}</p>}
        </article>

        <aside className="rail-panel" style={{ alignSelf: 'stretch', display: 'flex', flexDirection: 'column' }}>
          <header className="section-head" style={{ marginBottom: 14 }}>
            <h2>Attendance distribution</h2>
            <span className="section-head-meta tabular">{attStudents.length} students</span>
          </header>

          <div className="form-stack">
            {bands.map(b => {
              const pct = attStudents.length ? Math.round((b.count / attStudents.length) * 100) : 0
              return (
                <div key={b.label}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
                    <span>{b.label}</span>
                    <b className="tabular">{b.count} ({pct}%)</b>
                  </div>
                  <ProgressBar pct={pct} tone={b.tone} />
                </div>
              )
            })}
          </div>
          <p className="footnote" style={{ marginTop: 16 }}>
            Attendance below 70% places SDU students in the FX risk zone for affected courses.
          </p>
        </aside>
      </section>
    </div>
  )
}

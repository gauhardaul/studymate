import React, { useMemo, useState } from 'react'
import { initials } from '../../utils/format.js'
import { Icons } from '../../components/ui/Icons.jsx'
import { EmptyState, Pill, ProgressBar, Segmented, Status } from '../../components/ui/Primitives.jsx'

export function TeacherStudentsPage({ students, aiMap, pmsConnected, syncingPms, onSyncPms, onSelectStudent }) {
  const [filter, setFilter] = useState('all')
  const [cohort, setCohort] = useState('all')
  const [search, setSearch] = useState('')

  const cohorts = useMemo(
    () => [...new Set(students.map(s => s.cohort).filter(Boolean))].sort(),
    [students]
  )

  const atRiskCount = students.filter(s => s.risk_factors.length > 0).length

  const filtered = students.filter(s => {
    if (filter === 'risk' && s.risk_factors.length === 0) return false
    if (filter === 'good' && s.risk_factors.length > 0) return false
    if (cohort !== 'all' && s.cohort !== cohort) return false
    if (search.trim()) {
      const q = search.toLowerCase()
      return (
        s.name.toLowerCase().includes(q)
        || s.id.toLowerCase().includes(q)
        || (s.cohort || '').toLowerCase().includes(q)
      )
    }
    return true
  })

  const exportCSV = () => {
    if (!students.length) return
    const headers = ['Student Name', 'Student ID', 'Cohort', 'Attendance (%)', 'Risk Count', 'Risk Signals']
    const rows = students.map(s => [
      `"${s.name}"`,
      `"${s.id}"`,
      `"${s.cohort}"`,
      s.attendance != null ? `${s.attendance}%` : '—',
      s.risk_factors.length,
      `"${s.risk_factors.map(r => r.detail).join('; ')}"`,
    ])
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n')
    const link = document.createElement('a')
    link.setAttribute('href', encodeURI(csvContent))
    link.setAttribute('download', 'Class_Watchlist_Roster.csv')
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  return (
    <div className="page page-fade">
      <div className="toolbar">
        <Segmented
          label="Filter students"
          value={filter}
          onChange={setFilter}
          options={[
            { id: 'all', label: `All (${students.length})` },
            { id: 'risk', label: `At risk (${atRiskCount})` },
            { id: 'good', label: `On track (${students.length - atRiskCount})` },
          ]}
        />

        <div className="toolbar-end">
          {cohorts.length > 1 && (
            <select
              className="select"
              value={cohort}
              aria-label="Filter by cohort"
              onChange={e => setCohort(e.target.value)}
            >
              <option value="all">All cohorts</option>
              {cohorts.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          )}
          <div className="search">
            <Icons.Search size={15} />
            <input
              type="text"
              className="input"
              placeholder="Search name, ID, or cohort"
              value={search}
              onChange={e => setSearch(e.target.value)}
              aria-label="Search students"
            />
          </div>
          {pmsConnected && (
            <button type="button" className="btn-ghost btn-sm" onClick={onSyncPms} disabled={syncingPms}>
              <Icons.Refresh size={14} className={syncingPms ? 'spinning' : ''} /> {syncingPms ? 'Syncing…' : 'Sync PMS'}
            </button>
          )}
          <button type="button" className="btn-ghost btn-sm" onClick={exportCSV} disabled={!students.length}>
            <Icons.Download size={14} /> Export CSV
          </button>
        </div>
      </div>

      <section className="section-open">
        <header className="section-head">
          <h2>Student roster</h2>
          <span className="section-head-meta">{filtered.length} shown · Select a student to open profile & interventions</span>
        </header>

        <div className="sheet">
          {filtered.length ? (
            <>
              <div className="table-wrap teacher-table-desktop">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Cohort</th>
                      <th>Attendance</th>
                      <th>Risk status</th>
                      <th className="col-num">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map(s => {
                      const attTone = s.attendance == null ? 'neutral' : s.attendance < 70 ? 'danger' : s.attendance < 85 ? 'warning' : 'success'
                      const ai = aiMap[s.id]
                      return (
                        <tr
                          key={s.id}
                          className="row-clickable"
                          onClick={() => onSelectStudent(s.id, 'overview')}
                        >
                          <td>
                            <div className="student-cell">
                              <span className="avatar avatar-sm">{initials(s.name)}</span>
                              <div className="course-main">
                                <b>{s.name}</b>
                                <span>{s.id}</span>
                              </div>
                            </div>
                          </td>
                          <td className="text-sec">{s.cohort || '—'}</td>
                          <td>
                            {s.attendance != null ? (
                              <div className="att-inline">
                                <ProgressBar pct={s.attendance} tone={attTone === 'neutral' ? 'accent' : attTone} />
                                <b className={`tabular tone-${attTone}`}>{s.attendance}%</b>
                              </div>
                            ) : (
                              <span className="muted">—</span>
                            )}
                          </td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                              {s.risk_factors.length ? (
                                <Status tone="danger">
                                  {s.risk_factors[0].detail}
                                  {s.risk_factors.length > 1 ? ` +${s.risk_factors.length - 1}` : ''}
                                </Status>
                              ) : (
                                <Status tone="success">No risk signals</Status>
                              )}
                              {ai && <Pill tone={ai.risk_percent >= 50 ? 'danger' : ai.risk_percent >= 25 ? 'warning' : 'success'}>{ai.risk_percent}% AI</Pill>}
                            </div>
                          </td>
                          <td className="col-num">
                            <button
                              type="button"
                              className="link-btn"
                              onClick={e => { e.stopPropagation(); onSelectStudent(s.id, 'overview') }}
                            >
                              View profile <Icons.ChevronRight size={14} />
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              <ul className="student-list teacher-cards-mobile">
                {filtered.map(s => {
                  const attTone = s.attendance == null ? 'neutral' : s.attendance < 70 ? 'danger' : s.attendance < 85 ? 'warning' : 'success'
                  const ai = aiMap[s.id]
                  return (
                    <li key={s.id}>
                      <button
                        type="button"
                        className="teacher-mobile-card"
                        onClick={() => onSelectStudent(s.id, 'overview')}
                      >
                        <div className="teacher-mobile-top">
                          <span className="student-cell">
                            <span className="avatar avatar-sm">{initials(s.name)}</span>
                            <span className="course-main">
                              <b>{s.name}</b>
                              <span>{s.id}{s.cohort ? ` · ${s.cohort}` : ''}</span>
                            </span>
                          </span>
                          <span className={`att-value tone-${attTone}`}>
                            {s.attendance != null ? `${s.attendance}%` : '—'}
                          </span>
                        </div>
                        <div className="teacher-mobile-meta">
                          <span>
                            {s.risk_factors.length ? (
                              <Status tone="danger">
                                {s.risk_factors[0].detail}
                                {s.risk_factors.length > 1 ? ` +${s.risk_factors.length - 1}` : ''}
                              </Status>
                            ) : (
                              <Status tone="success">No risk signals</Status>
                            )}
                          </span>
                          {ai && <Pill tone={ai.risk_percent >= 50 ? 'danger' : ai.risk_percent >= 25 ? 'warning' : 'success'}>{ai.risk_percent}% AI</Pill>}
                          <span className="link-btn">View profile <Icons.ChevronRight size={13} /></span>
                        </div>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </>
          ) : (
            <EmptyState
              icon={<Icons.Users size={20} />}
              title="No students match"
              text="Try clearing the search query or switching filters."
            />
          )}
        </div>
      </section>
    </div>
  )
}

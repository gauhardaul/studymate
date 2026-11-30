import React, { useCallback, useEffect, useState } from 'react'
import { api } from '../../services/api.js'
import { initials } from '../../utils/format.js'
import { Icons } from '../../components/ui/Icons.jsx'
import { EmptyState, PageLoader, Pill, Status, Tabs } from '../../components/ui/Primitives.jsx'

export function TeacherStudentDetailPage({ studentId, token, aiRow, initialTab = 'overview', onBack }) {
  const [data, setData] = useState(null)
  const [interventions, setInterventions] = useState([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState(initialTab)
  const [actionType, setActionType] = useState('Consultation Request')
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  useEffect(() => {
    setTab(initialTab || 'overview')
  }, [studentId, initialTab])

  const loadData = useCallback(() => {
    setLoading(true)
    Promise.all([
      api(`/api/teacher/students/${studentId}`, token),
      api(`/api/teacher/students/${studentId}/interventions`, token),
    ])
      .then(([d, inv]) => {
        setData(d)
        setInterventions(inv.items || [])
        setErr('')
      })
      .catch(e => setErr(e.message))
      .finally(() => setLoading(false))
  }, [studentId, token])

  useEffect(() => { loadData() }, [loadData])

  const submitIntervention = async e => {
    e.preventDefault()
    if (!notes.trim()) return
    setSubmitting(true); setErr(''); setMsg('')
    try {
      const res = await api(`/api/teacher/students/${studentId}/interventions`, token, {
        method: 'POST',
        body: JSON.stringify({ action_type: actionType, notes: notes.trim() }),
      })
      setMsg(res.message || 'Advisory note recorded.')
      setNotes('')
      loadData()
    } catch (e2) {
      setErr(e2.message)
    } finally {
      setSubmitting(false)
    }
  }

  if (loading && !data) return <PageLoader label="Loading student profile…" />
  if (err && !data) {
    return (
      <div className="page page-narrow">
        <button type="button" className="btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }} onClick={onBack}>
          <Icons.ArrowLeft size={14} /> Back to students
        </button>
        <div className="alert-box alert-danger">{err}</div>
      </div>
    )
  }

  const student = data?.student || {}
  const riskFactors = data?.risk_factors || []
  const courses = data?.courses || []
  const tutoring = data?.tutoring_requests || []
  const attTone = data?.attendance == null ? 'neutral' : data.attendance < 75 ? 'danger' : 'success'

  return (
    <div className="page page-fade">
      {/* Breadcrumb + Student Header */}
      <div className="toolbar">
        <div className="breadcrumb">
          <button type="button" className="link-btn" onClick={onBack}>
            <Icons.ArrowLeft size={14} /> Students
          </button>
          <span>/</span>
          <span>{student.name || studentId}</span>
        </div>
        <button
          type="button"
          className="btn-primary btn-sm"
          onClick={() => setTab('interventions')}
        >
          <Icons.Send size={14} /> Log intervention
        </button>
      </div>

      {/* Unified Student Identity & Key Metrics Sheet (replaces 4 stacked boxes) */}
      <section className="student-identity-sheet" aria-label="Student profile summary">
        <div className="student-identity-top">
          <div className="student-cell">
            <div className="avatar avatar-lg">{initials(student.name)}</div>
            <div>
              <h2 style={{ fontSize: 19 }}>{student.name || 'Student'}</h2>
              <p className="muted" style={{ fontSize: 13 }}>
                {studentId}{student.cohort ? ` · ${student.cohort}` : ''}
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            {aiRow && (
              <Pill tone={aiRow.risk_percent >= 50 ? 'danger' : aiRow.risk_percent >= 25 ? 'warning' : 'success'}>
                {aiRow.risk_percent}% AI risk · Est. GPA {aiRow.predicted_gpa.toFixed(2)}
              </Pill>
            )}
            <Status tone={riskFactors.length ? 'danger' : 'success'}>
              {riskFactors.length ? `${riskFactors.length} active risk signal${riskFactors.length > 1 ? 's' : ''}` : 'No risk signals'}
            </Status>
          </div>
        </div>

        <div className="student-identity-metrics">
          <div>
            <span>Term attendance</span>
            <b className={attTone !== 'neutral' ? `tone-${attTone}` : ''}>{data.attendance != null ? `${data.attendance}%` : '—'}</b>
          </div>
          <div>
            <span>Risk signals</span>
            <b className={riskFactors.length ? 'tone-danger' : 'tone-success'}>{riskFactors.length}</b>
          </div>
          <div>
            <span>Interventions & tutoring</span>
            <b>{interventions.length}<span className="muted" style={{ fontSize: 12.5, fontWeight: 500, marginLeft: 6 }}>· {tutoring.length} open tutoring</span></b>
          </div>
        </div>
      </section>

      <Tabs
        label="Student profile tabs"
        value={tab}
        onChange={setTab}
        options={[
          { id: 'overview', label: 'Overview & Courses' },
          { id: 'interventions', label: 'Interventions & Notes', badge: interventions.length || null },
        ]}
      />

      {tab === 'overview' ? (
        <section className="split-wide" role="tabpanel">
          <div className="section-open">
            <header className="section-head">
              <h2>Courses this term</h2>
              <span className="section-head-meta">{courses.length} courses</span>
            </header>
            <div className="sheet">
              {courses.length ? (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Course</th>
                        <th>Code</th>
                        <th className="col-num">Score</th>
                      </tr>
                    </thead>
                    <tbody>
                      {courses.map((c, idx) => (
                        <tr key={idx}>
                          <td><b>{c.course}</b></td>
                          <td className="muted">{c.code}</td>
                          <td className={`col-num ${c.score != null && c.score < 60 ? 'tone-danger' : ''}`}>
                            <b>{c.score != null ? `${c.score}%` : 'In progress'}</b>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState icon={<Icons.Book size={20} />} title="No courses recorded" />
              )}
            </div>
          </div>

          <aside className="overview-rail">
            <div className="rail-panel">
              <header className="section-head" style={{ marginBottom: 12 }}><h2>Active risk factors</h2></header>
              {riskFactors.length ? (
                <ul className="risk-list">
                  {riskFactors.map((r, i) => (
                    <li key={i}>
                      <span className="dot dot-danger" />
                      <span>{r.detail}{r.courses?.length ? ` (${r.courses.join(', ')})` : ''}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted" style={{ fontSize: 13.5 }}>No active academic risk factors detected for this student.</p>
              )}
            </div>

            {tutoring.length > 0 && (
              <div className="section-open">
                <header className="section-head">
                  <h2>Tutoring requests</h2>
                  <span className="count-pill">{tutoring.length}</span>
                </header>
                <div className="sheet">
                  <ul className="course-list">
                    {tutoring.map(r => (
                      <li key={r.id} className="course-row request-row">
                        <div className="course-main">
                          <b>{r.course}</b>
                          <span>{r.preferred_time}{r.note ? ` · ${r.note}` : ''}</span>
                        </div>
                        <Status tone="warning">Requested</Status>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </aside>
        </section>
      ) : (
        <section className="split-wide" role="tabpanel">
          <div className="card">
            <header className="card-head">
              <div>
                <h2>Record advisory note or intervention</h2>
                <p className="muted" style={{ fontSize: 12.5, marginTop: 2 }}>Saved to student history and notifies the student</p>
              </div>
            </header>

            <form onSubmit={submitIntervention} className="form-stack">
              <label>
                Intervention type
                <select className="select select-block" value={actionType} onChange={e => setActionType(e.target.value)}>
                  <option value="Consultation Request">Academic Consultation Request</option>
                  <option value="Tutoring Referral">Tutoring Center Referral</option>
                  <option value="Attendance Warning">Formal Attendance Warning</option>
                  <option value="Commendation">Academic Commendation</option>
                </select>
              </label>
              <label>
                Advisory note
                <textarea
                  className="input textarea"
                  rows={4}
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="Specify next steps, office hours, or action items for the student…"
                  maxLength={500}
                />
              </label>
              {msg && <div className="alert-box alert-success" role="status"><Icons.CheckCircle size={15} /> {msg}</div>}
              {err && <div className="alert-box alert-danger" role="alert">{err}</div>}
              <button type="submit" className="btn-primary" disabled={!notes.trim() || submitting} style={{ alignSelf: 'flex-start' }}>
                <Icons.Send size={15} /> {submitting ? 'Sending…' : 'Send advisory note'}
              </button>
            </form>
          </div>

          <aside className="rail-panel">
            <header className="section-head" style={{ marginBottom: 12 }}>
              <h2>Intervention history</h2>
              <span className="count-pill">{interventions.length}</span>
            </header>

            {interventions.length ? (
              <div>
                {interventions.map((inv, i) => (
                  <div className="intervention-item" key={i}>
                    <div className="intervention-head">
                      <span>{inv.action_type}</span>
                      <span>{new Date(inv.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                    </div>
                    <p className="intervention-notes">{inv.notes}</p>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<Icons.FileText size={20} />}
                title="No interventions recorded yet"
                text="Advisory notes sent to this student will appear here chronologically."
              />
            )}
          </aside>
        </section>
      )}
    </div>
  )
}

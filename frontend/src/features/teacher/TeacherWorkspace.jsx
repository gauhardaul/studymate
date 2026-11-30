import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { api } from '../../services/api.js'
import {
  TEACHER_MOBILE_PRIMARY, TEACHER_NAV_GROUPS,
  getTeacherPageMeta, readTeacherHash, writeTeacherHash,
} from '../../app/navigation.js'
import { AppShell } from '../../layouts/AppShell.jsx'
import { AvatarMenu } from '../../components/AvatarMenu.jsx'
import { Icons } from '../../components/ui/Icons.jsx'
import { PageLoader, Status, ThemeToggle } from '../../components/ui/Primitives.jsx'
import { SupportPage } from '../support/SupportPage.jsx'
import { TeacherOverviewPage } from './TeacherOverviewPage.jsx'
import { TeacherStudentsPage } from './TeacherStudentsPage.jsx'
import { TeacherAtRiskPage } from './TeacherAtRiskPage.jsx'
import { TeacherAnalyticsPage } from './TeacherAnalyticsPage.jsx'
import { TeacherStudentDetailPage } from './TeacherStudentDetailPage.jsx'

export function TeacherWorkspace({ token, user, logout, onUpdateUser, theme, toggleTheme }) {
  const initialRoute = readTeacherHash()
  const [tab, setTabState] = useState(initialRoute.tab)
  const [selectedStudentId, setSelectedStudentId] = useState(initialRoute.studentId)
  const [studentInitialTab, setStudentInitialTab] = useState('overview')

  const [students, setStudents] = useState(null)
  const [analytics, setAnalytics] = useState(null)
  const [aiRows, setAiRows] = useState([])
  const [pmsConnected, setPmsConnected] = useState(false)
  const [syncingPms, setSyncingPms] = useState(false)
  const [syncErr, setSyncErr] = useState('')
  const [toast, setToast] = useState('')

  const showToast = (text, ms = 3500) => {
    setToast(text)
    setTimeout(() => setToast(''), ms)
  }

  const navigate = useCallback((nextTab, studentId = null, detailSubTab = 'overview') => {
    setTabState(nextTab)
    setSelectedStudentId(studentId)
    setStudentInitialTab(detailSubTab)
    writeTeacherHash(nextTab, studentId)
  }, [])

  useEffect(() => {
    if (typeof window !== 'undefined' && (!window.location.hash || !window.location.hash.startsWith('#/teacher'))) {
      window.history.replaceState(null, '', '#/teacher/overview')
    }
    const onHash = () => {
      const next = readTeacherHash()
      setTabState(next.tab)
      setSelectedStudentId(next.studentId)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const loadTeacherData = useCallback(() => {
    Promise.all([
      api('/api/teacher/students', token),
      api('/api/teacher/analytics/attendance-performance', token),
      api('/api/teacher/monitoring/students', token).catch(() => ({ items: [] })),
    ]).then(([s, a, m]) => {
      setStudents(s.items || [])
      setPmsConnected(Boolean(s.pms_connected))
      setAnalytics(a)
      setAiRows(m?.items || [])
    }).catch(e => {
      setSyncErr(e.message)
      setStudents([])
      setAnalytics({ points: [], correlation: null, note: '' })
    })
  }, [token])

  useEffect(() => { loadTeacherData() }, [loadTeacherData])

  const syncPms = async () => {
    setSyncingPms(true); setSyncErr('')
    try {
      await api('/api/sdu/pms/sync', token, { method: 'POST' })
      loadTeacherData()
      showToast('Synced roster from SDU PMS')
    } catch (err) {
      setSyncErr(err.message)
    } finally {
      setSyncingPms(false)
    }
  }

  const aiMap = useMemo(() => Object.fromEntries(aiRows.map(r => [r.student_id, r])), [aiRows])
  const selectedStudent = students?.find(s => s.id === selectedStudentId) || null
  const atRiskCount = students
    ? students.filter(s => s.risk_factors.length > 0 || (aiMap[s.id]?.risk_percent ?? 0) >= 50).length
    : 0

  const [title, subtitle] = getTeacherPageMeta(tab, selectedStudent?.name || selectedStudentId)
  const navActiveTab = tab === 'student-detail' ? 'students' : tab

  const sidebarFooter = () => (
    pmsConnected ? (
      <div className="sync-row">
        <div className="sync-text">
          <Status tone="success">PMS connected</Status>
          <small>SDU Teacher scope</small>
        </div>
        <button
          type="button"
          className="icon-btn icon-btn-sm"
          onClick={syncPms}
          disabled={syncingPms}
          title="Sync roster from SDU PMS"
          aria-label="Sync roster from SDU PMS"
        >
          <Icons.Refresh size={15} className={syncingPms ? 'spinning' : ''} />
        </button>
      </div>
    ) : (
      <div className="sync-row">
        <div className="sync-text">
          <Status tone="neutral">Teacher workspace</Status>
          <small>{students ? `${students.length} students in scope` : 'Loading…'}</small>
        </div>
      </div>
    )
  )

  return (
    <AppShell
      roleLabel="SDU Faculty"
      navGroups={TEACHER_NAV_GROUPS}
      mobilePrimaryIds={TEACHER_MOBILE_PRIMARY}
      activeTab={navActiveTab}
      onSelectTab={id => navigate(id)}
      badges={{ 'at-risk': atRiskCount }}
      title={title}
      subtitle={subtitle}
      crumbLabel={tab === 'overview' ? 'Class Overview' : title}
      hidePageHeader={tab === 'overview' || tab === 'student-detail'}
      toast={toast}
      sidebarFooter={sidebarFooter}
      topbarActions={
        <>
          {toggleTheme && <ThemeToggle theme={theme} toggleTheme={toggleTheme} />}
          <AvatarMenu
            user={user}
            logout={logout}
            token={token}
            onUpdateUser={onUpdateUser}
            onOpenSupport={() => navigate('support')}
          />
        </>
      }
    >
      {syncErr && (
        <div className="alert-box alert-danger" style={{ marginBottom: 16 }}>
          <Icons.AlertTriangle size={16} /><span>{syncErr}</span>
        </div>
      )}

      {tab === 'support' ? (
        <SupportPage token={token} defaultEmail={user?.email || ''} page="teacher" />
      ) : !students || !analytics ? (
        <PageLoader label="Loading your cohort…" />
      ) : tab === 'student-detail' && selectedStudentId ? (
        <TeacherStudentDetailPage
          studentId={selectedStudentId}
          token={token}
          aiRow={aiMap[selectedStudentId]}
          initialTab={studentInitialTab}
          onBack={() => navigate('students')}
        />
      ) : tab === 'students' ? (
        <TeacherStudentsPage
          students={students}
          aiMap={aiMap}
          pmsConnected={pmsConnected}
          syncingPms={syncingPms}
          onSyncPms={syncPms}
          onSelectStudent={(id, sub) => navigate('student-detail', id, sub)}
        />
      ) : tab === 'at-risk' ? (
        <TeacherAtRiskPage
          students={students}
          aiRows={aiRows}
          aiMap={aiMap}
          onSelectStudent={(id, sub) => navigate('student-detail', id, sub)}
        />
      ) : tab === 'analytics' ? (
        <TeacherAnalyticsPage students={students} analytics={analytics} />
      ) : (
        <TeacherOverviewPage
          students={students}
          aiMap={aiMap}
          pmsConnected={pmsConnected}
          syncingPms={syncingPms}
          onSyncPms={syncPms}
          onSelectStudent={(id, sub) => navigate('student-detail', id, sub)}
          onNavigate={id => navigate(id)}
        />
      )}
    </AppShell>
  )
}

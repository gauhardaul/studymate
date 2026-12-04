import { useCallback, useEffect, useState } from 'react'
import { api } from '../services/api.js'
import { normalizeSchedule } from '../schedule.js'

export function useDeadlines(token, connected) {
  const [data, setData] = useState(null)
  const [err, setErr] = useState('')
  const [version, setVersion] = useState(0)

  useEffect(() => {
    if (!connected || !token) return
    let active = true
    const load = () => api('/api/sdu/deadlines?days=7', token)
      .then(result => { if (active) { setData(result); setErr('') } })
      .catch(e => { if (active) setErr(e.message) })
    load()
    const timer = setInterval(load, 30000)
    const onVisible = () => { if (!document.hidden) load() }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      active = false
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [token, connected, version])

  return { data, err, refresh: () => setVersion(v => v + 1) }
}

export function usePastAttendance(token, connected, termsBack) {
  const [state, setState] = useState({ termsBack: 0, list: [], loading: false, failed: false })
  useEffect(() => {
    if (!connected || termsBack <= 0 || !token) return
    let cancelled = false
    setState({ termsBack, list: [], loading: true, failed: false })
    api(`/api/sdu/attendance?terms_back=${termsBack}`, token)
      .then(d => !cancelled && setState({ termsBack, list: d?.attendance || [], loading: false, failed: false }))
      .catch(() => !cancelled && setState({ termsBack, list: [], loading: false, failed: true }))
    return () => { cancelled = true }
  }, [token, connected, termsBack])
  return state.termsBack === termsBack ? state : { termsBack, list: [], loading: termsBack > 0, failed: false }
}

export function useSduWorkspace(token, onUnreadChange) {
  const [sduStatus, setSduStatus] = useState(null)
  const [sduChecking, setSduChecking] = useState(true)
  const [sduCheckError, setSduCheckError] = useState('')
  const [sduLoading, setSduLoading] = useState(false)
  const [syncVersion, setSyncVersion] = useState(0)
  const [syncError, setSyncError] = useState('')
  const [sduData, setSduData] = useState({
    profile: null,
    schedule: null,
    scheduleIssue: null,
    transcript: null,
    attendance: null,
    attendanceIssue: null,
    attendanceFetchedAt: null,
    lastFetched: null,
    error: null,
  })

  const refreshUnread = useCallback(() => {
    if (!token) return
    api('/api/student/notifications', token)
      .then(d => onUnreadChange?.(d.unread_count))
      .catch(() => {})
  }, [token, onUnreadChange])

  const checkSduStatus = useCallback(async () => {
    setSduCheckError('')
    try {
      const s = await api('/api/sdu/status', token)
      setSduStatus(s)
      return s
    } catch (e) {
      setSduCheckError(e.message || 'Could not check SDU connection status.')
      return null
    } finally {
      setSduChecking(false)
    }
  }, [token])

  const loadSduLiveData = useCallback(async () => {
    setSduLoading(true)
    try {
      const [profRes, schedRes, transRes, attRes] = await Promise.allSettled([
        api('/api/sdu/profile', token),
        api('/api/sdu/schedule', token),
        api('/api/sdu/transcript', token),
        api('/api/sdu/attendance?year=2026&term=1', token),
      ])

      const prof = profRes.status === 'fulfilled' ? profRes.value : null
      const sched = schedRes.status === 'fulfilled'
        ? normalizeSchedule(Array.isArray(schedRes.value) ? schedRes.value : (schedRes.value?.schedule || schedRes.value?.items || []))
        : []
      const scheduleIssue = schedRes.status === 'rejected'
        ? { stale: false, message: schedRes.reason?.message || 'SDU did not answer.' }
        : schedRes.value?.stale
          ? { stale: true, message: schedRes.value.reason, since: schedRes.value.fetched_at }
          : null
      const trans = transRes.status === 'fulfilled'
        ? (Array.isArray(transRes.value) ? transRes.value : (transRes.value?.courses || transRes.value?.transcript || []))
        : []
      const att = attRes.status === 'fulfilled'
        ? (Array.isArray(attRes.value) ? attRes.value : (attRes.value?.attendance || attRes.value?.items || attRes.value?.data || []))
        : []
      const attendanceIssue = attRes.status === 'rejected'
        ? { message: attRes.reason?.message || 'SDU attendance did not respond.' }
        : attRes.value?.stale
          ? { message: attRes.value.reason || 'SDU is showing saved attendance records.', since: attRes.value.fetched_at }
          : null
      const lastF = prof?.fetched_at || schedRes.value?.fetched_at || transRes.value?.fetched_at || new Date().toISOString()

      const anyErr = [profRes, schedRes, transRes, attRes].find(r => r.status === 'rejected')
      if (anyErr?.reason) {
        const errMsg = String(anyErr.reason.message || '').toLowerCase()
        if (errMsg.includes('expired') || errMsg.includes('reconnect') || errMsg.includes('2fa')) {
          setSduStatus({ connected: false })
        }
      }

      setSduData(prev => ({
        profile: prof || prev.profile,
        schedule: sched.length ? sched : (scheduleIssue ? prev.schedule : sched),
        scheduleIssue,
        transcript: trans.length ? trans : prev.transcript,
        attendance: attRes.status === 'fulfilled' ? att : prev.attendance,
        attendanceIssue,
        attendanceFetchedAt: attRes.status === 'fulfilled'
          ? attRes.value?.fetched_at || (Array.isArray(att) ? att.find(row => row?.updated_at)?.updated_at : null) || null
          : prev.attendanceFetchedAt,
        lastFetched: lastF,
        error: anyErr?.reason?.message || null,
      }))
    } catch (e) {
      console.warn('SDU Live Load Error:', e)
    } finally {
      setSduLoading(false)
    }
  }, [token])

  useEffect(() => {
    let cancelled = false
    setSduChecking(true)
    ;(async () => {
      const status = await checkSduStatus()
      if (cancelled || !status?.connected) return
      refreshUnread()
      await loadSduLiveData()
      if (cancelled) return
      try {
        const res = await api('/api/sdu/sync?auto=true', token, { method: 'POST' })
        if (!cancelled && res?.synced) setSyncVersion(v => v + 1)
        if (!cancelled && res?.new_notifications) refreshUnread()
      } catch (e) {
        if (!cancelled) {
          setSyncError(e.message || 'Could not sync with SDU.')
          if (/reconnect|expired/i.test(e.message || '')) setSduStatus({ connected: false })
        }
      }
    })()
    return () => { cancelled = true }
  }, [checkSduStatus, loadSduLiveData, refreshUnread, token])

  const syncSdu = useCallback(async () => {
    setSyncError('')
    setSduLoading(true)
    try {
      const res = await api('/api/sdu/sync', token, { method: 'POST' })
      setSduStatus(prev => ({
        ...prev,
        connected: true,
        demo_mode: res.demo_mode ?? prev?.demo_mode,
        updated_at: res.updated_at,
      }))
      await loadSduLiveData()
      setSyncVersion(v => v + 1)
      refreshUnread()
      return res
    } catch (e) {
      setSyncError(e.message || 'Could not sync with SDU.')
      if (e.message && (e.message.includes('reconnect') || e.message.includes('expired'))) {
        setSduStatus({ connected: false })
      }
      throw e
    } finally {
      setSduLoading(false)
    }
  }, [token, loadSduLiveData, refreshUnread])

  const disconnectSdu = useCallback(async () => {
    await api('/api/sdu/disconnect', token, { method: 'POST' })
    setSduStatus({ connected: false, demo_mode: false })
    setSyncError('')
    setSduData({
      profile: null,
      schedule: null,
      scheduleIssue: null,
      transcript: null,
      attendance: null,
      attendanceIssue: null,
      attendanceFetchedAt: null,
      lastFetched: null,
      error: null,
    })
  }, [token])

  const bumpSyncVersion = useCallback(() => setSyncVersion(v => v + 1), [])

  return {
    sduStatus,
    sduChecking,
    sduCheckError,
    sduLoading,
    sduData,
    syncVersion,
    syncError,
    checkSduStatus,
    loadSduLiveData,
    syncSdu,
    disconnectSdu,
    refreshUnread,
    bumpSyncVersion,
  }
}

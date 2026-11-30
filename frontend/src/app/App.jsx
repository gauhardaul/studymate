import React, { useEffect, useState } from 'react'
import { useTheme } from '../hooks/useTheme.js'
import { LoginPage } from '../features/auth/LoginPage.jsx'
import { SduCallback } from '../features/auth/SduCallback.jsx'
import { StudentWorkspace } from '../features/student/StudentWorkspace.jsx'
import { TeacherWorkspace } from '../features/teacher/TeacherWorkspace.jsx'

export function App() {
  const [session, setSession] = useState(() => {
    try { return JSON.parse(localStorage.getItem('session')) } catch { return null }
  })
  const [theme, toggleTheme, setTheme] = useTheme()

  const login = s => {
    try { localStorage.setItem('session', JSON.stringify(s)) } catch {}
    setSession(s)
  }

  const logout = () => {
    try { localStorage.removeItem('session') } catch {}
    if (typeof window !== 'undefined' && window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname)
    }
    setSession(null)
  }

  const updateUser = updatedUser => {
    if (!session) return
    const next = { ...session, user: updatedUser }
    try { localStorage.setItem('session', JSON.stringify(next)) } catch {}
    setSession(next)
  }

  useEffect(() => {
    const onAuthExpired = () => {
      try { localStorage.removeItem('session') } catch {}
      setSession(null)
    }
    window.addEventListener('auth:expired', onAuthExpired)
    return () => window.removeEventListener('auth:expired', onAuthExpired)
  }, [])

  const isCallback = typeof window !== 'undefined' && window.location.pathname.startsWith('/auth/sdu/callback')
  if (isCallback) return <SduCallback onLogin={login} />

  if (!session) {
    return <LoginPage onLogin={login} theme={theme} toggleTheme={toggleTheme} />
  }

  if (session.user?.role === 'teacher') {
    return (
      <TeacherWorkspace
        token={session.access_token}
        user={session.user}
        logout={logout}
        onUpdateUser={updateUser}
        theme={theme}
        toggleTheme={toggleTheme}
      />
    )
  }

  return (
    <StudentWorkspace
      token={session.access_token}
      user={session.user}
      logout={logout}
      onUpdateUser={updateUser}
      theme={theme}
      toggleTheme={toggleTheme}
      setTheme={setTheme}
    />
  )
}

import React, { useEffect, useRef, useState } from 'react'
import { api, getSduCallbackUri } from '../../services/api.js'
import { Icons } from '../../components/ui/Icons.jsx'
import { LogoLoader } from '../../components/ui/Primitives.jsx'

export function SduCallback({ onLogin }) {
  const [status, setStatus] = useState('processing')
  const [errorMsg, setErrorMsg] = useState('')
  const calledRef = useRef(false)

  useEffect(() => {
    if (calledRef.current) return
    calledRef.current = true

    const params = new URLSearchParams(window.location.search)
    const code = params.get('code')
    const state = params.get('state')
    const error = params.get('error')
    const errorDesc = params.get('error_description')

    if (error) {
      setStatus('error')
      setErrorMsg(errorDesc || `SDU authorization was canceled or denied (${error}).`)
      return
    }
    if (!state) {
      setStatus('error')
      setErrorMsg('Missing state parameter in OAuth callback.')
      return
    }

    let isMounted = true
    ;(async () => {
      try {
        const data = await api('/api/sdu/callback', null, {
          method: 'POST',
          body: JSON.stringify({
            code,
            state,
            redirect_uri: getSduCallbackUri(),
            error,
            error_description: errorDesc,
          }),
        })
        if (isMounted) {
          window.history.replaceState({}, '', '/')
          onLogin(data)
        }
      } catch (err) {
        if (isMounted) {
          setStatus('error')
          setErrorMsg(err.message || 'Failed to complete SDU connection.')
        }
      }
    })()

    return () => { isMounted = false }
  }, [onLogin])

  if (status === 'error') {
    return (
      <div className="sdu-callback-container">
        <div className="sdu-callback-card">
          <div className="onboard-icon tint-danger"><Icons.AlertTriangle size={24} /></div>
          <h2>Couldn&apos;t connect to SDU</h2>
          <p>{errorMsg}</p>
          <button
            type="button"
            className="btn-primary btn-lg"
            onClick={() => {
              window.history.replaceState({}, '', '/')
              window.location.href = '/'
            }}
          >
            Back to sign in
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="sdu-callback-container">
      <div className="sdu-callback-card">
        <LogoLoader size={56} />
        <h2>Connecting to SDU…</h2>
        <p>Checking your SDU account. Grades and schedule load right after.</p>
      </div>
    </div>
  )
}

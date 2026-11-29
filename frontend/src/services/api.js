/* API client and SDU callback URL helpers — preserves existing backend contracts. */

const RENDER_BACKEND_URL = 'https://studymate-knap.onrender.com'
const CANONICAL_SDU_CALLBACK = 'https://studymate-mu-smoky.vercel.app/auth/sdu/callback'

export function getApiBase() {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname
    if (host !== 'localhost' && host !== '127.0.0.1') {
      return RENDER_BACKEND_URL
    }
  }
  if (import.meta.env.VITE_API_URL && !import.meta.env.VITE_API_URL.includes('studymate-res1')) {
    return import.meta.env.VITE_API_URL
  }
  return ''
}

export function getSduCallbackUri() {
  if (typeof window === 'undefined') return CANONICAL_SDU_CALLBACK
  const origin = window.location.origin
  const host = window.location.hostname
  if (host === 'localhost' || host === '127.0.0.1') {
    return `${origin}/auth/sdu/callback`
  }
  if (host.includes('onrender.com')) {
    return 'https://studymate-knap.onrender.com/auth/sdu/callback'
  }
  if (host === 'studymate.vercel.app') {
    return 'https://studymate.vercel.app/auth/sdu/callback'
  }
  if (host.includes('studymate-git-main')) {
    return 'https://studymate-git-main-meiirzhans-projects.vercel.app/auth/sdu/callback'
  }
  return CANONICAL_SDU_CALLBACK
}

export async function api(path, token, options = {}) {
  const base = getApiBase()
  let res
  try {
    res = await fetch(`${base}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
    })
  } catch {
    throw new Error('Unable to connect to server. Please wait a few seconds while backend wakes up.')
  }

  if (res.status === 401 && token) {
    try { localStorage.removeItem('session') } catch {}
    window.dispatchEvent(new CustomEvent('auth:expired'))
    throw new Error('Session expired. Please sign in again.')
  }

  const rawText = await res.text()
  let body = {}
  if (rawText) {
    try {
      body = JSON.parse(rawText)
    } catch {
      body = { detail: rawText.slice(0, 120) }
    }
  }

  if (!res.ok) {
    let msg = `Request failed (${res.status})`
    if (typeof body.detail === 'string') {
      msg = body.detail
    } else if (typeof body.message === 'string') {
      msg = body.message
    } else if (typeof body.error === 'string') {
      msg = body.error
    } else if (body.detail && typeof body.detail === 'object') {
      msg = Array.isArray(body.detail)
        ? body.detail.map(d => d.msg || JSON.stringify(d)).join('; ')
        : (body.detail.message || JSON.stringify(body.detail))
    }
    const error = new Error(msg)
    error.status = res.status
    error.body = body
    throw error
  }
  return body
}

/* Formatting, date, string cleanup, and password strength helpers. */

import { classTimes } from '../schedule.js'

export const DAY_NAMES = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
export const DAY_SHORT = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export function timeOfDay() {
  const h = new Date().getHours()
  if (h < 12) return 'morning'
  if (h < 18) return 'afternoon'
  return 'evening'
}

export function fmtDate() {
  return new Intl.DateTimeFormat('en', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date())
}

export function initials(name = '') {
  return name.split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || 'U'
}

export function formatClassTime(s) {
  const [start, end] = classTimes(s)
  if (!start) return 'Time TBD'
  return end ? `${start} – ${end}` : start
}

export function getPasswordStrength(pw) {
  if (!pw) return { score: 0, label: 'Enter password', cls: '' }
  let score = 0
  if (pw.length >= 6) score++
  if (pw.length >= 8) score++
  if (/[A-Z]/.test(pw) && /[0-9]/.test(pw)) score++
  if (/[^A-Za-z0-9]/.test(pw)) score++

  if (score <= 1) return { score: 1, label: 'Weak', cls: 'active-weak' }
  if (score === 2) return { score: 2, label: 'Fair', cls: 'active-medium' }
  if (score === 3) return { score: 3, label: 'Good', cls: 'active-good' }
  return { score: 4, label: 'Strong', cls: 'active-strong' }
}

export function timeAgo(isoDate) {
  if (!isoDate) return ''
  try {
    const diff = Date.now() - new Date(isoDate).getTime()
    const mins = Math.floor(diff / 60000)
    if (mins < 1) return 'just now'
    if (mins === 1) return '1 min ago'
    if (mins < 60) return `${mins} min ago`
    const hours = Math.floor(mins / 60)
    if (hours === 1) return '1 hour ago'
    if (hours < 24) return `${hours} hours ago`
    const days = Math.floor(hours / 24)
    if (days === 1) return 'yesterday'
    if (days < 7) return `${days} days ago`
    return new Date(isoDate).toLocaleDateString('en-GB', { month: 'short', day: 'numeric' })
  } catch {
    return ''
  }
}

export function dueLabel(iso) {
  const due = new Date(iso)
  const now = new Date()
  const startOfDay = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const days = Math.round((startOfDay(due) - startOfDay(now)) / 86400000)
  const day = days < 0
    ? due.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
    : days === 0
      ? 'Today'
      : days === 1
        ? 'Tomorrow'
        : due.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
  return `${day}, ${due.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
}

export function fmtDay(iso) {
  return iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : ''
}

export function fmtMonth(key) {
  const [y, m] = key.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

export function fmtNum(value, decimals = 1) {
  if (value == null) return '—'
  return Number(value).toFixed(decimals).replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1')
}

export function numberOrNull(value) {
  return value === '' || value == null ? null : Number(value)
}

export function cleanCourseName(name = '') {
  return String(name)
    .replace(/\s*\(\d+\+\d+\+\d+\)/g, '')
    .replace(/\s*\[[^\]]*\]/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

export const stripTeacher = (name = '') => cleanCourseName(name).replace(/\s*\([^()]*\)\s*$/, '')

export function courseTitle(name, code) {
  const clean = cleanCourseName(name || '')
  const c = String(code || '').trim()
  return c && clean.toUpperCase().startsWith(c.toUpperCase() + ' ') ? clean.slice(c.length).trim() : clean
}

const LESSON_TYPES = { N: 'Lecture', P: 'Practice', L: 'Lab' }
export const lessonType = t => LESSON_TYPES[String(t || '').trim().toUpperCase()] || t || 'Lecture'
export const teacherName = t => String(t || '').split(',')[0].trim()

export function shortLabel(text = '', max = 28) {
  if (text.length <= max) return text
  const head = Math.ceil((max - 1) / 2)
  return `${text.slice(0, head).trimEnd()}…${text.slice(text.length - (max - 1 - head)).trimStart()}`
}

export function nextWeekdaySlots(count = 5, times = ['10:00', '13:00', '15:00']) {
  const out = []
  const d = new Date()
  while (out.length < count * times.length) {
    d.setDate(d.getDate() + 1)
    const day = d.getDay()
    if (day === 0 || day === 6) continue
    const label = d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
    times.forEach(t => out.push(`${label}, ${t}`))
  }
  return out
}

/* Academic status, SDU institutional attendance/grade thresholds, and transcript calculations.
   Preserves exact SDU institutional policy (ABSENCE_WARN = 25%, ABSENCE_LIMIT = 30%, LOW_GRADE_THRESHOLD = 60). */

import { ectsOf } from '../gpa.js'

export const DEGREE_CREDITS = 240
export const ABSENCE_WARN = 25
export const ABSENCE_LIMIT = 30
export const LOW_GRADE_THRESHOLD = 60

export const absenceOf = a => Number(a.absence_percent ?? a.absence ?? 0) || 0
export const attendanceTitle = a => a.lesson || a.course_name || a.course_title || a.course || a.subject || a.name || 'Course'
export const absenceTone = abs => (abs >= ABSENCE_LIMIT ? 'danger' : abs >= ABSENCE_WARN ? 'warning' : 'success')

export const isInProgress = c => ['IP', 'I'].includes(String(c.letter_grade ?? c.grade ?? '').trim().toUpperCase())
export const isFailed = c => c.passed === false && !isInProgress(c)

export function formatScore(score) {
  if (score == null || score === '') return '—'
  const n = Number(score)
  return Number.isFinite(n) ? `${n}%` : '—'
}

export function latestSemester(transcript = []) {
  const sems = transcript.map(c => Number(c.semester)).filter(n => !Number.isNaN(n) && n > 0)
  return sems.length ? Math.max(...sems) : null
}

export function gpaStanding(gpa) {
  if (gpa == null) return { tone: 'neutral', label: 'No grades yet' }
  if (gpa >= 3.5) return { tone: 'success', label: "Dean's list" }
  if (gpa >= 2.0) return { tone: 'success', label: 'Good standing' }
  return { tone: 'danger', label: 'Academic warning' }
}

export function attendanceStanding(pct) {
  if (pct >= 90) return { tone: 'success', label: 'On track' }
  if (pct >= 70) return { tone: 'warning', label: 'Watch absences' }
  return { tone: 'danger', label: 'At risk' }
}

export function gradeTone(letter) {
  const l = String(letter || '').toUpperCase().trim()
  if (l.startsWith('A')) return 'success'
  if (l.startsWith('B')) return 'accent'
  if (l.startsWith('C') || l.startsWith('D')) return 'warning'
  if (l.startsWith('F')) return 'danger'
  return 'neutral'
}

export function calcOverallAttendance(attendanceList) {
  if (!attendanceList || !attendanceList.length) return 100.0
  const valid = attendanceList.filter(
    a => (a.absence_percent != null || a.absence != null) && !Number.isNaN(Number(a.absence_percent ?? a.absence))
  )
  if (!valid.length) return 100.0
  const avgAbsence = valid.reduce((sum, a) => sum + Number(a.absence_percent ?? a.absence), 0) / valid.length
  return Math.max(0, Math.min(100, Math.round((100 - avgAbsence) * 10) / 10))
}

export const CREDIT_CATEGORIES = [
  { id: 'major', label: 'Major (CSS, INF)', prefixes: ['CSS', 'INF'] },
  { id: 'math', label: 'Math & science (MAT, PHY, STA)', prefixes: ['MAT', 'PHY', 'STA'] },
  { id: 'general', label: 'General education', prefixes: ['HIS', 'ENG', 'MDE', 'KAZ', 'RUS', 'TUR', 'PHL', 'SOC', 'POL', 'PE'] },
]

export function creditBreakdown(transcript = []) {
  const totals = { major: 0, math: 0, general: 0, other: 0 }
  transcript.filter(c => c.passed === true).forEach(c => {
    const prefix = String(c.course_code || '').trim().split(/\s+/)[0].toUpperCase()
    const cat = CREDIT_CATEGORIES.find(k => k.prefixes.includes(prefix))
    totals[cat ? cat.id : 'other'] += ectsOf(c)
  })
  return totals
}

export function currentTermCourses(transcript = []) {
  const sem = latestSemester(transcript)
  return transcript
    .filter(c => Number(c.semester) === sem && c.course_code)
    .map(c => ({ code: c.course_code, course: c.course_name || c.course_code, score: c.grade_percent ?? null }))
}

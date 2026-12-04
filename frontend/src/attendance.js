import { classTimes, getDayOrder, mergeBlocks, sortSchedule } from './schedule.js'
import { ABSENCE_WARN, attendanceTitle } from './utils/academics.js'
import { cleanCourseName, courseTitle } from './utils/format.js'

const key = value => String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ')
const nameKey = value => key(cleanCourseName(value))
const usable = value => value != null && value !== '' && Number.isFinite(Number(value)) && Number(value) >= 0
const number = value => usable(value) ? Number(value) : null
const percent = value => usable(value) && Number(value) <= 100 ? Number(value) : null
const bounded = (allowance, scheduled) => allowance == null ? null : Math.max(0, Math.min(allowance, scheduled ?? Infinity))

function sameCourse(row, otherCode, otherName) {
  return row.course_code && otherCode
    ? key(row.course_code) === key(otherCode)
    : nameKey(attendanceTitle(row)) === nameKey(otherName || otherCode)
}

function matchesTerm(row, lesson) {
  return row.year != null && row.term != null && key(row.year) === key(lesson.year) && key(row.term) === key(lesson.term)
}

const minutes = time => {
  if (!time) return NaN
  const [hour, minute] = time.split(':').map(Number)
  return hour * 60 + minute
}

// A class can span several portal periods. A class count is available only when
// the dated journal hours reconcile with a same-term timetable of 50-minute periods.
export function scheduledClassAllowance(row, schedule, remaining, allowance) {
  if (!remaining || allowance == null || !Array.isArray(row.sessions)) return null
  const upcoming = row.sessions.filter(session => session.status === 'upcoming')
  if (upcoming.length !== remaining) return null

  const lessons = schedule.filter(lesson =>
    matchesTerm(row, lesson) && sameCourse(row, lesson.course_code, lesson.course_name))
  const sections = new Set(lessons.map(lesson => lesson.section).filter(Boolean))
  if (sections.size > 1) return null
  if (lessons.some(lesson => {
    const [start, end] = classTimes(lesson)
    return minutes(end) - minutes(start) !== 50 || !lesson.lesson_type
  })) return null

  const byDate = new Map()
  for (const { date } of upcoming) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null
    byDate.set(date, (byDate.get(date) || 0) + 1)
  }

  const blocks = mergeBlocks(sortSchedule(lessons))
  const sizes = []
  for (const [date, hours] of byDate) {
    const day = new Date(`${date}T00:00:00Z`).getUTCDay() || 7
    const daily = blocks.filter(block => getDayOrder(block) === day).map(block => block._parts.length)
    if (daily.reduce((sum, size) => sum + size, 0) !== hours) return null
    sizes.push(...daily)
  }
  if (!sizes.length || sizes.some(size => size !== sizes[0])) return null
  return { classes: Math.min(sizes.length, Math.floor(allowance / sizes[0])), hoursPerClass: sizes[0] }
}

function standing({ fx, level, policyHours, conditional, remaining, absence }) {
  if (fx) return { label: 'FX limit reached', tone: 'danger', priority: 0 }
  if (conditional != null && conditional < 0) return { label: 'Unmarked hours may reach FX', tone: 'warning', priority: 1 }
  if (policyHours === 0) return { label: 'No allowance left', tone: 'warning', priority: 2 }
  if (remaining === 0) return { label: 'No sessions left', tone: 'neutral', priority: 5 }
  if (level === 'warning' || level === 'danger' || absence >= ABSENCE_WARN) {
    return { label: 'Near FX limit', tone: 'warning', priority: 3 }
  }
  if (policyHours == null) return { label: 'Allowance unavailable', tone: 'neutral', priority: 4 }
  return { label: 'Within limit', tone: 'success', priority: 6 }
}

export function buildAttendanceCourses(rows, schedule, journal, { staleSchedule = false } = {}) {
  // The Risk endpoint sometimes falls back to locally stored sessions. Those
  // records have no term denominator, so they cannot supply an SDU allowance.
  const budgets = journal?.data_source === 'sdu_journal' ? journal.safe_to_skip?.items || [] : []
  const records = rows.length ? rows : budgets.map(item => ({ lesson: item.name || item.code, course_code: item.code === item.name ? null : item.code }))

  return records.map(row => {
    const liveHours = number(row.hours)
    const liveAbsent = number(row.absent_hours ?? row.absent)
    const livePending = number(row.pending)
    const candidates = budgets.filter(item => sameCourse(row, item.code === item.name ? null : item.code, item.name))
    const candidate = candidates.length === 1 ? candidates[0] : null
    const budget = candidate &&
      (liveHours == null || liveHours === candidate.hours) &&
      (liveAbsent == null || liveAbsent === candidate.absent) &&
      (livePending == null || livePending === candidate.pending) ? candidate : null
    const conflicted = Boolean(candidate && !budget)
    const hours = liveHours ?? number(budget?.hours)
    const absent = liveAbsent ?? number(budget?.absent)
    const pending = livePending ?? (budget?.pending > 0 ? number(budget.pending) : null)
    const absence = percent(row.absence_percent ?? row.absence) ?? percent(budget?.absence_pct)
    const remaining = row.completed === true ? 0 : number(row.remaining)
    const policyHours = number(budget?.remaining_skips)
    const remainingHours = bounded(policyHours, remaining)
    const conditional = pending > 0 && Number.isFinite(budget?.remaining_if_pending_absent)
      ? budget.remaining_if_pending_absent : null
    const scheduled = schedule.find(lesson => sameCourse(row, lesson.course_code, lesson.course_name))
    const rawCode = row.course_code || (budget?.code !== budget?.name ? budget?.code : null) || scheduled?.course_code
    const code = rawCode && nameKey(rawCode) !== nameKey(attendanceTitle(row)) ? rawCode : null

    return {
      key: [code || row.lesson || row.course_name, row.year, row.term].join('/'),
      code, name: courseTitle(scheduled?.course_name || attendanceTitle(row), code),
      attendance: absence == null ? null : Math.round((100 - absence) * 10) / 10,
      hours, absent, pending, remaining, policyHours, remainingHours, absence, conflicted,
      permitted: number(row.permitted ?? budget?.permitted),
      present: number(row.present),
      limit: number(budget?.limit),
      conditionalHours: bounded(conditional, remaining),
      pendingFx: conditional != null && conditional < 0,
      classes: staleSchedule ? null : scheduledClassAllowance(row, schedule, remaining, remainingHours),
      status: standing({ fx: budget?.fx, level: budget?.level, policyHours, conditional, remaining, absence }),
      sessions: Array.isArray(row.sessions)
        ? row.sessions.filter(s => s?.date && s.status !== 'upcoming').sort((a, b) => b.date.localeCompare(a.date)) : [],
    }
  }).sort((a, b) => a.status.priority - b.status.priority
    || (a.remainingHours ?? Infinity) - (b.remainingHours ?? Infinity)
    || a.name.localeCompare(b.name))
}

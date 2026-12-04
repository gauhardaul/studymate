import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildAttendanceCourses, scheduledClassAllowance } from './attendance.js'

const course = {
  course_code: 'INF 101', lesson: 'Database Systems', year: 2026, term: 1,
  hours: 30, present: 16, absent: 6, permitted: 1, pending: 4, remaining: 3,
}
const budget = {
  code: 'INF 101', name: 'Database Systems', hours: 30, absent: 6, permitted: 1, pending: 4,
  limit: 8, remaining_skips: 2, remaining_if_pending_absent: -2, fx: false,
  level: 'danger', absence_pct: 20,
}
const journal = item => ({ data_source: 'sdu_journal', safe_to_skip: { items: [item] } })

test('preserves the Risk allowance and keeps unmarked hours conditional', () => {
  const [row] = buildAttendanceCourses([course], [], journal(budget))
  assert.equal(row.attendance, 80)
  assert.equal(row.remainingHours, 2)
  assert.equal(row.conditionalHours, 0)
  assert.equal(row.pending, 4)
  assert.equal(row.absent, 6)
  assert.equal(row.pendingFx, true)
  assert.equal(row.status.label, 'Unmarked hours may reach FX')
})

test('uses the journal FX flag at the threshold and distinguishes a zero allowance below it', () => {
  const over = { ...budget, absent: 9, pending: 0, remaining_skips: 0, fx: true }
  const at = { ...over, absent: 8, fx: false }
  for (const [item, label] of [[over, 'FX limit reached'], [at, 'No allowance left']]) {
    const [row] = buildAttendanceCourses([{ ...course, absent: item.absent, pending: 0 }], [], journal(item))
    assert.equal(row.remainingHours, 0)
    assert.equal(row.status.label, label)
  }
})

test('showing a term allowance accounts for a small or finished schedule', () => {
  const clean = { ...budget, pending: 0, remaining_if_pending_absent: 2, level: 'warning' }
  for (const remaining of [0, 1]) {
    const [row] = buildAttendanceCourses([{ ...course, pending: 0, remaining }], [], journal(clean))
    assert.equal(row.policyHours, 2)
    assert.equal(row.remainingHours, remaining)
    assert.equal(row.pending, 0)
    if (remaining === 0) assert.equal(row.status.label, 'No sessions left')
  }
})

test('never fills gaps with a fallback, inconsistent totals, or another course', () => {
  const [missing] = buildAttendanceCourses([{ lesson: 'Database Systems', absence_percent: 0 }], [], null)
  assert.equal(missing.attendance, 100)
  assert.equal(missing.remainingHours, null)
  const [unknown] = buildAttendanceCourses([{ lesson: 'Database Systems' }], [], null)
  assert.equal(unknown.attendance, null)
  const [fallback] = buildAttendanceCourses([course], [], { ...journal(budget), data_source: 'attendance_sessions' })
  assert.equal(fallback.remainingHours, null)
  const [conflict] = buildAttendanceCourses([{ ...course, absent: 7 }], [], journal(budget))
  assert.equal(conflict.conflicted, true)
  assert.equal(conflict.remainingHours, null)
  const [different] = buildAttendanceCourses([course], [], journal({ ...budget, code: 'INF 201' }))
  assert.equal(different.remainingHours, null)
})

test('only converts verified upcoming periods into whole classes of consistent length', () => {
  const period = { course_code: 'INF 101', lesson_type: 'Lab', section: '1', year: 2026, term: 1 }
  const lessons = [
    { ...period, weekday: 'Monday', start_time: '09:30', end_time: '10:20' },
    { ...period, weekday: 'Monday', start_time: '10:30', end_time: '11:20' },
    { ...period, weekday: 'Tuesday', start_time: '10:30', end_time: '11:20' },
  ]
  const hour = date => ({ date, status: 'upcoming' })
  const sessions = ['2026-12-07', '2026-12-07', '2026-12-14', '2026-12-14'].map(hour)
  assert.deepEqual(scheduledClassAllowance({ ...course, sessions }, lessons, 4, 3), { classes: 1, hoursPerClass: 2 })
  assert.deepEqual(scheduledClassAllowance({ ...course, sessions }, lessons, 4, 1), { classes: 0, hoursPerClass: 2 })
  assert.equal(scheduledClassAllowance({ ...course, sessions: [...sessions, hour('2026-12-08')] }, lessons, 5, 3), null)
  assert.equal(scheduledClassAllowance({ ...course, sessions }, lessons, 3, 3), null)
  assert.equal(scheduledClassAllowance({ ...course, sessions }, lessons.map(s => ({ ...s, term: 2 })), 4, 3), null)
  const [stale] = buildAttendanceCourses([{ ...course, sessions, remaining: 4 }], lessons, journal(budget), { staleSchedule: true })
  assert.equal(stale.remainingHours, 2)
  assert.equal(stale.classes, null)
})

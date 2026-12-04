import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  absencePercent, attendanceRiskCourses, gradeRiskCourses, nearestDeadlines, FX_PERCENT, WATCH_PERCENT,
} from './academicRisk.js'

// ─── thresholds ───────────────────────────────────────────────────

test('thresholds are 30% FX and 23% watch', () => {
  assert.equal(FX_PERCENT, 30)
  assert.equal(WATCH_PERCENT, 23)
})

test('absence % uses confirmed hours over that course\'s own contact hours (not a fixed 45)', () => {
  assert.equal(absencePercent({ hours: 45, absent: 6 }), 13.3)
  assert.equal(absencePercent({ hours: 30, absent: 6 }), 20)
  assert.equal(absencePercent({ hours: 60, absent: 0 }), 0)
})

test('absence % is null when contact hours are missing, never guessed', () => {
  assert.equal(absencePercent({ hours: null, absent: 3 }), null)
  assert.equal(absencePercent({ hours: 0, absent: 3 }), null)
  assert.equal(absencePercent({ hours: 45, absent: null }), null)
})

// ─── attendance risk ──────────────────────────────────────────────

test('unmarked hours are never counted as confirmed absence', () => {
  // 2 confirmed absent of 45. The 20 pending hours must not raise the percentage.
  assert.equal(absencePercent({ hours: 45, absent: 2, pending: 20 }), 4.4)
})

test('if any course is above 23%, only those are shown, highest first', () => {
  const r = attendanceRiskCourses([
    { code: 'A', hours: 45, absent: 12 },  // 26.7%
    { code: 'B', hours: 45, absent: 11 },  // 24.4%
    { code: 'C', hours: 45, absent: 5 },   // 11.1%
  ])
  assert.deepEqual(r.items.map(c => c.code), ['A', 'B'])
  assert.equal(r.items[0].status.label, 'High priority')
})

test('if no course is above 23%, the two highest are shown as Watch', () => {
  const r = attendanceRiskCourses([
    { code: 'A', hours: 45, absent: 9 },   // 20%
    { code: 'B', hours: 45, absent: 6 },   // 13.3%
    { code: 'C', hours: 45, absent: 3 },   // 6.7%
  ])
  assert.deepEqual(r.items.map(c => c.code), ['A', 'B'])
  assert.ok(r.items.every(c => c.status.label === 'Watch'))
})

test('30% or more is FX limit reached', () => {
  const r = attendanceRiskCourses([{ code: 'A', hours: 30, absent: 9 }]) // exactly 30%
  assert.equal(r.items[0].status.label, 'FX limit reached')
})

test('no confirmed absences gives a positive empty state', () => {
  assert.deepEqual(attendanceRiskCourses([{ code: 'A', hours: 45, absent: 0, pending: 10 }]), { empty: true, items: [] })
})

test('attendance rules do not change grades (no GPA input here)', () => {
  const r = attendanceRiskCourses([{ code: 'A', hours: 45, absent: 12, grade: 85 }])
  assert.equal(r.items[0].grade, 85)
})

// ─── grade risk ───────────────────────────────────────────────────

test('courses below the passing threshold come first, lowest first', () => {
  const r = gradeRiskCourses([
    { code: 'A', grade: 72 },
    { code: 'B', grade: 48 },
    { code: 'C', grade: 55 },
  ], { passingThreshold: 60 })
  assert.deepEqual(r.items.map(c => c.code), ['B', 'C'])
  assert.equal(r.items[0].status.label, 'High priority')
})

test('missing grades are skipped, never treated as zero', () => {
  const r = gradeRiskCourses([
    { code: 'A', grade: null },
    { code: 'B', grade: undefined },
    { code: 'C', grade: 80 },
  ], { passingThreshold: 60 })
  assert.deepEqual(r.items.map(c => c.code), ['C'])
  assert.equal(r.items[0].status.label, 'On track')
})

test('no grades at all gives the awaiting-grades empty state', () => {
  assert.deepEqual(gradeRiskCourses([{ code: 'A', grade: null }], { passingThreshold: 60 }), { empty: true, items: [] })
})

test('completed courses are excluded from current grade risk', () => {
  const r = gradeRiskCourses([{ code: 'OLD', grade: 30, completed: true }, { code: 'NOW', grade: 70 }], { passingThreshold: 60 })
  assert.deepEqual(r.items.map(c => c.code), ['NOW'])
})

test('previous-semester courses are excluded (isCurrent false)', () => {
  const r = gradeRiskCourses([{ code: 'PREV', grade: 20, isCurrent: false }, { code: 'NOW', grade: 90 }], { passingThreshold: 60 })
  assert.deepEqual(r.items.map(c => c.code), ['NOW'])
})

test('above passing but under target: Needs improvement, lowest two', () => {
  const r = gradeRiskCourses([
    { code: 'A', grade: 66 },
    { code: 'B', grade: 74 },
    { code: 'C', grade: 90 },
  ], { passingThreshold: 60, target: 80 })
  assert.deepEqual(r.items.map(c => c.code), ['A', 'B'])
  assert.equal(r.items[0].status.label, 'Needs improvement')
})

test('no target and nothing below passing: all graded courses are On track', () => {
  const r = gradeRiskCourses([{ code: 'A', grade: 88 }], { passingThreshold: 60 })
  assert.equal(r.items[0].status.label, 'On track')
})

// ─── deadline risk ────────────────────────────────────────────────

const NOW = Date.parse('2026-12-04T18:00:00Z')

test('shows only the nearest due time, including ties', () => {
  const r = nearestDeadlines([
    { name: 'Later', due: '2026-12-10T10:00:00Z' },
    { name: 'Soon 1', due: '2026-12-05T10:00:00Z' },
    { name: 'Soon 2', due: '2026-12-05T10:00:00Z' },
  ], NOW)
  assert.deepEqual(r.map(d => d.name), ['Soon 1', 'Soon 2'])
})

test('confirmed submitted items are excluded', () => {
  const r = nearestDeadlines([
    { name: 'Done', due: '2026-12-05T10:00:00Z', submitted: true },
    { name: 'Open', due: '2026-12-06T10:00:00Z', submitted: false },
  ], NOW)
  assert.deepEqual(r.map(d => d.name), ['Open'])
})

test('unknown submission status is kept and not labelled overdue', () => {
  const r = nearestDeadlines([{ name: 'Unknown', due: '2026-12-05T10:00:00Z' }], NOW)
  assert.equal(r[0].unknownStatus, true)
})

test('past deadlines are not shown as upcoming', () => {
  assert.deepEqual(nearestDeadlines([{ name: 'Past', due: '2026-12-01T10:00:00Z' }], NOW), [])
})

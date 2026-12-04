// Pure rules for the Academic Risk page (Grade / Attendance / Deadline risk).
// No React and no imports, so they run with `node --test`.
//
// Thresholds:
//   - FX_PERCENT: the verified university limit. 30% or more confirmed absence means FX.
//   - WATCH_PERCENT: an application warning threshold, NOT an official FX rule.

export const FX_PERCENT = 30
export const WATCH_PERCENT = 23

const finite = value => value != null && value !== '' && Number.isFinite(Number(value))

// ─── Attendance risk ──────────────────────────────────────────────

/**
 * Confirmed absence percentage for one course.
 * Only confirmed absent hours count. Unmarked ("pending") hours and future classes are ignored.
 * Returns null when the course has no verified contact-hour total, so it is never guessed.
 */
export function absencePercent(course) {
  const hours = finite(course?.hours) ? Number(course.hours) : null
  const absent = finite(course?.absent) ? Number(course.absent) : null
  if (!hours || hours <= 0 || absent == null || absent < 0) return null
  return Math.round((absent / hours) * 1000) / 10
}

export function attendanceStatus(percent) {
  if (percent == null) return null
  if (percent >= FX_PERCENT) return { label: 'FX limit reached', tone: 'danger' }
  if (percent > WATCH_PERCENT) return { label: 'High priority', tone: 'danger' }
  return { label: 'Watch', tone: 'warning' }
}

/**
 * Which courses the Attendance Risk tab shows.
 *  - Any course above WATCH_PERCENT: show those, highest first.
 *  - Otherwise: show the two courses with the highest confirmed absence percentage.
 *  - No confirmed absences at all: `empty` is true, so the page shows a positive empty state.
 */
export function attendanceRiskCourses(courses = []) {
  const rows = courses
    .map(c => ({ ...c, absencePct: absencePercent(c) }))
    .filter(c => c.absencePct != null && c.absencePct > 0)
    .sort((a, b) => b.absencePct - a.absencePct || String(a.code).localeCompare(String(b.code)))

  if (!rows.length) return { empty: true, items: [] }

  const above = rows.filter(c => c.absencePct > WATCH_PERCENT)
  const picked = above.length ? above : rows.slice(0, 2)
  return {
    empty: false,
    items: picked.map(c => ({ ...c, status: attendanceStatus(c.absencePct) })),
  }
}

// ─── Grade risk ───────────────────────────────────────────────────

/**
 * Current-grade risk.
 *  - Only current-term courses count. Completed courses are excluded.
 *  - A missing grade is skipped, never treated as 0.
 *  - Courses below `passingThreshold` come first (High priority).
 *  - If none are below it, the lowest courses below `target` are shown (Needs improvement).
 *  - Otherwise the graded courses are On track, but only if there is data for them.
 * Sorted from lowest to highest score.
 */
export function gradeRiskCourses(courses = [], { passingThreshold, target = null } = {}) {
  const graded = courses
    .filter(c => c && c.isCurrent !== false && c.completed !== true)
    .filter(c => finite(c.grade))
    .map(c => ({ ...c, grade: Number(c.grade) }))
    .sort((a, b) => a.grade - b.grade || String(a.code).localeCompare(String(b.code)))

  if (!graded.length) return { empty: true, items: [] }

  const below = graded.filter(c => c.grade < passingThreshold)
  if (below.length) {
    return { empty: false, items: below.map(c => ({ ...c, status: { label: 'High priority', tone: 'danger' } })) }
  }

  if (finite(target)) {
    const under = graded.filter(c => c.grade < Number(target))
    if (under.length) {
      return {
        empty: false,
        items: under.slice(0, 2).map(c => ({ ...c, status: { label: 'Needs improvement', tone: 'warning' } })),
      }
    }
  }

  return { empty: false, items: graded.map(c => ({ ...c, status: { label: 'On track', tone: 'success' } })) }
}

// ─── Deadline risk ────────────────────────────────────────────────

/**
 * Nearest upcoming deadlines.
 *  - Confirmed submitted or completed items are excluded.
 *  - Unknown submission status is kept, but it is never labelled overdue or unfinished.
 *  - Only items with the earliest due time are returned, so equal deadlines are all shown.
 */
export function nearestDeadlines(deadlines = [], now = Date.now()) {
  const upcoming = deadlines
    .filter(d => d && finite(new Date(d.due).getTime()))
    .map(d => ({ ...d, dueMs: new Date(d.due).getTime() }))
    .filter(d => d.submitted !== true && d.completed !== true)
    .filter(d => d.dueMs >= now)
    .sort((a, b) => a.dueMs - b.dueMs)

  if (!upcoming.length) return []
  const first = upcoming[0].dueMs
  return upcoming
    .filter(d => d.dueMs === first)
    .map(d => ({ ...d, unknownStatus: d.submitted == null && d.completed == null }))
}

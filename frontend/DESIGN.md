# StudyMate — Design System & Frontend Architecture

StudyMate is a **calm academic workspace** for university students and faculty. Every screen serves **one primary user goal**, surfaces the core answer first, and reveals detailed analytics, simulations, and settings through progressive disclosure.

---

## 1. Core UX Principles

1. **One screen = one primary user goal.** Overview shows standing, next activity, and warnings only; productivity tools, detailed analytics, and reports live in their own destinations.
2. **At most 3 headline KPIs per screen.** Supporting metrics use tabular figures and secondary hierarchy.
3. **Color communicates meaning, not decoration.** Neutral cool-slate surfaces provide structure; StudyMate indigo marks interactive focus and active navigation; green, amber, and red are strictly semantic status colors.
4. **No duplicate chrome.** Sync status lives in the sidebar footer and Connected Accounts; critical integration errors surface inline only when broken.
5. **Summary-to-detail navigation.** Both Students (Grades → Course Breakdown & Notes, Overview → Tasks/Risk) and Teachers (Class Overview / Students Table → Tabbed Student Profile & Interventions) move cleanly from high-level lists to focused detail views.
6. **Accessible by default.** Keyboard-reachable controls, visible `:focus-visible` rings, semantic landmarks (`<aside>`, `<nav>`, `<main>`, `role="dialog"`, `role="tablist"`, `role="tabpanel"`), skip link, tabular numerals (`font-variant-numeric: tabular-nums`), and WCAG 2.2 AA contrast in both light and dark modes.

---

## 2. Information Architecture

All navigation IDs, labels, page titles, mobile tabs, notification destinations, and hash deep links are centralized in [`src/app/navigation.js`](src/app/navigation.js).

### Student Workspace (Grouped Collapsible Sidebar)
- **Workspace:** `Overview` (`#/overview`), `Schedule` (`#/schedule`), `Grades` (`#/grades`), `Attendance` (`#/attendance`), `Tasks & Deadlines` (`#/tasks`)
- **Performance:** `Academic Risk` (`#/risk`), `Analytics & Insights` (`#/insights`), `Goals` (`#/goals`)
- **Study Tools:** `What-if Planner` (`#/what-if`), `Focus Timer` (`#/focus`), `Progress Reports` (`#/reports`)
- **Account:** `Notifications` (`#/notifications`), `Profile & Settings` (`#/settings`), `Help & Support` (`#/support`)

**Mobile Navigation (`<= 900px`):** Exactly 5 destinations — `Overview`, `Schedule`, `Grades`, `Tasks`, and `More` (opens a grouped bottom drawer containing all secondary destinations and sync status).

### Teacher Workspace (Grouped Collapsible Sidebar)
- **Teaching:** `Class Overview` (`#/teacher/overview`), `Students` (`#/teacher/students`), `Students at Risk` (`#/teacher/at-risk`), `Academic Analytics` (`#/teacher/analytics`), plus drill-down `Student Profile & Interventions` (`#/teacher/students/<id>`)
- **Account:** `Help & Support` (`#/teacher/support`)

**Mobile Navigation (`<= 900px`):** `Overview`, `Students`, `At Risk`, `Analytics`, and `More`.

---

## 3. Design Tokens (`src/styles/tokens.css`)

| Category | Light Mode | Dark Mode | Usage |
|---|---|---|---|
| Background (`--bg`) | `#F7F8FA` | `#0C0F14` | App canvas |
| Surface (`--surface`) | `#FFFFFF` | `#141820` | Cards, tables, sidebar, modals |
| Subtle surface (`--surface-2`) | `#F2F4F7` | `#1B202B` | Table headers, segmented controls, hover states |
| Border (`--border`) | `#E4E7EC` | `#252C38` | 1px hairline structural dividers |
| Primary text (`--text-primary`) | `#101828` | `#F2F4F7` | Headings, values, body |
| Secondary text (`--text-secondary`) | `#475467` | `#B4BCC9` | Descriptions, labels |
| Muted text (`--text-muted`) | `#667085` | `#858FA1` | Metadata, footnotes |
| Accent (`--accent`) | `#4F46E5` | `#6366F1` | Primary actions, active tabs/nav |
| Success (`--success`) | `#15803D` | `#4ADE80` | Passing grades, on-track status |
| Warning (`--warning`) | `#B45309` | `#FBBF24` | Approaching 30% FX limit, caution |
| Danger (`--danger`) | `#DC2626` | `#F87171` | Overdue deadlines, FX risk, failing grades |

### Typography, Spacing & Radii
- **Font:** `Inter` (`--font`), tabular numerals on all metrics, timers, dates, percentages, and tables.
- **Scale:** Topbar title `20px / 600`, card/section heading `15px / 600`, body `14px / 400`, secondary/table `13.5px`, labels `12.5px / 500`, uppercase nav group labels `11px / 600`.
- **Spacing:** 4-pt grid (`--space-1` through `--space-8`), cards `20px 24px` (`16px` on mobile), vertical section rhythm `20px`.
- **Radii:** Concentric scale — `--radius-xs` `6px`, `--radius-sm` `8px`, `--radius` `10px`, `--radius-lg` `14px` (cards), `--radius-xl` `18px` (modals/drawers).
- **Motion:** Explicit property transitions (`140ms–180ms`, `cubic-bezier(0.2, 0, 0, 1)`), respecting `prefers-reduced-motion: reduce`. No `transition: all`, no decorative gradients or animated overlays.
- **Breakpoints:** Desktop (`> 1100px`), Compact desktop (`901px–1100px`), Tablet/Mobile shell (`<= 900px`), Single-column mobile (`<= 640px`, validated down to `360px`).

---

## 4. Standardized UI Patterns (`src/components/ui/Primitives.jsx` & `src/layouts/AppShell.jsx`)

- `AppShell` — Collapsible desktop sidebar, sticky topbar, mobile 5-item bottom bar, portal-rendered `More` drawer, and toast notification container.
- `Metric` / `.metric-grid` / `.summary-strip` — Headline KPI displays (max 3 per screen).
- `Tabs` & `Segmented` — Accessible tablists with `role="tab"`, `aria-selected`, and `role="tabpanel"`.
- `Modal` — Portal-rendered at `document.body` (never clipped by ancestor CSS contexts) with `role="dialog"`, `aria-modal="true"`, Escape handling, and backdrop dismiss.
- `Status`, `Pill`, `.tag`, `.grade`, `.alert-box` — Unified semantic indicators.
- `EmptyState`, `PageLoader`, `SkeletonDashboard`, `ErrorBoundary` — Explicit loading, empty, disconnected, and error states.
- `.data-table` + responsive mobile card views (`<= 720px`) — Scannable academic tables on desktop, zero-overflow stacked cards on mobile.

---

## 5. Frontend Module Architecture (`frontend/src/`)

```text
src/
  main.jsx                       # Minimal entrypoint + consolidated CSS imports
  app/
    App.jsx                      # Session state, auth:expired handler, role router
    navigation.js                # Single source of truth for nav, titles, aliases, hash routing
  layouts/
    AppShell.jsx                 # Shared Student/Teacher shell (sidebar, topbar, mobile nav)
  components/
    AvatarMenu.jsx               # User popover + inline display-name edit
    NotificationsDropdown.jsx    # Topbar bell popover + NotifRow
    ui/
      Icons.jsx                  # Shared SVG vector icons
      Primitives.jsx             # Reusable UI primitives & portal Modal
  hooks/
    useTheme.js                  # Light/dark theme state (sm_theme)
    useSduData.js                # SDU live data, sync, deadlines, past attendance hooks
  services/
    api.js                       # Fetch wrapper, auth header, 401 handling, callback URI
  utils/
    academics.js                 # SDU thresholds (25%/30% absence, 60% low grade), GPA/credit helpers
    format.js                    # Dates, course name cleanup, timeAgo, password strength
  styles/
    tokens.css                   # Light & dark semantic tokens
    base.css                     # Reset, typography, utilities, print styles
    components.css               # App shell, buttons, inputs, tables, cards, modals, responsive rules
    features.css                 # Feature-scoped screen styles
  features/
    auth/                        # LoginPage, SduPortalForm, ForgotPasswordModal, SduCallback,
                                 # SduOnboardCard, MoodleConnectModal, SetPasswordModal
    student/                     # StudentWorkspace, OverviewPage, SchedulePage, GradesPage,
                                 # AttendancePage, TasksPage, InsightsPage, GoalsPage,
                                 # WhatIfPage, FocusPage, ReportsPage, NotificationsPage, SettingsPage
    monitoring/                  # AcademicRiskPage, DifficultForecast
    support/                     # SupportPage, SupportModal, SupportForm
    teacher/                     # TeacherWorkspace, TeacherOverviewPage, TeacherStudentsPage,
                                 # TeacherAtRiskPage, TeacherAnalyticsPage, TeacherStudentDetailPage
  gpa.js, goals.js, schedule.js, study.js, monitoring.js, deadlineExport.js  # Pure domain modules + unit tests
  StudyTools.jsx, Monitoring.jsx # Shared study components & compatibility exports
```

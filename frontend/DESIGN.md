# StudyMate — Design System & UX Architecture (V2)

> Design StudyMate as an **SDU Architectural Editorial Workspace**: grounded in the real SDU University campus photograph (`frontend/public/sdu-campus.jpg`), built with open typography-led layouts, unified metric bands, crisp academic ledgers, and calm progressive disclosure. Every screen serves **one primary user goal**.

---

## 1. SDU Visual Identity

- **Campus Photography Anchor:** `frontend/public/sdu-campus.jpg` (`--sdu-campus-photo`) is preserved naturally with aspect-safe `cover` framing (never stretched or replaced by decorative gradients):
  - **Authentication (`LoginPage`):** Full-bleed atmospheric sunlit campus backdrop in light mode and calm twilight campus in dark mode, with a subtle left-side readability scrim behind display copy, a frosted glass sign-in card on the right, and a dedicated SDU panoramic campus header on mobile.
  - **Student Overview & Teacher Class Overview:** Architectural campus welcome hero banner framing the sunlit SDU entrance and crest on the right while integrating personalized greeting, date eyebrow, and frosted context controls on the left.
  - **SDU Onboarding:** Campus banner welcoming unconnected accounts to link `my.sdu.edu.kz`.
- **Color Palette (Derived from the SDU Campus):**
  - **Light Surfaces:** Warm architectural limestone canvas `--bg: #F6F6F3`, crisp paper `--surface: #FFFFFF`, quiet rail tint `--surface-panel: #FAFAF8`, hairline rules `--border: #E3E5DF`.
  - **Dark Surfaces:** Calm evening slate-navy `--bg: #0C111A`, elevated `--surface: #121925`, rail `--surface-panel: #0F1621`, borders `--border: #202B3D`.
  - **Brand Accent:** SDU University Cobalt `--accent: #1B4D8E` (light) / `#4E8DF5` (dark), complemented sparingly by SDU crest bronze-gold `--sdu-gold: #C9923E` for architectural accents only.
  - **Semantic Status (meaning only):** Forest emerald `#16794B` (good), warm amber `#B35C0A` (caution), crimson `#C5283D` (risk / FX / overdue).

---

## 2. Composition Philosophy (Anti Card-Soup)

Cards exist only when they serve a clear functional boundary (e.g., an editorial ledger sheet, an interactive tool, or a dialog). Avoid wrapping every metric, heading, and list inside disconnected white boxes:

1. **Unified Horizontal Metric Bands (`.kpi-band`):** Replace grids of 3 floating KPI cards with one hairline-divided summary strip. Use `.kpi-band-weighted` so the primary academic metric leads visually while secondary metrics stay calm and proportional.
2. **Open Content Sections (`.section-open`):** Primary timelines, upcoming schedules, deadline feeds, and report groups sit directly on the canvas beneath crisp typographic section headers (`.section-head`) and subtle horizontal dividers.
3. **Architectural Ledger Sheets (`.sheet`):** Structured tables and dense course lists live inside a single crisp hairline-bordered sheet rather than nested cards.
4. **Quiet Contextual Rails (`.rail-panel`):** Secondary panels (Needs Attention, Personal Checklist, Cohort Attendance Bands, What-if Live Outcome) wrap tightly around their content (`align-self: start`) — never stretched into empty whitespace.
5. **Consistent Column Alignment:** Both the slim sticky utility topbar and main content share the exact same centered container (`max-width: 1160px`, `padding: 0 32px`).

---

## 3. Typography & Tokens

- **Display / Headings:** `Plus Jakarta Sans` (600–700, `-0.02em` tracking) for page headers, hero greetings, and focal KPI numerals.
- **UI & Data:** `Inter` (400–600) with `font-variant-numeric: tabular-nums` on every GPA, percentage, credit total, timer, and date column.
- **Radii:** Crisp architectural scale (`4px` / `6px` / `8px` / `12px` / `16px`).
- **Motion:** Explicit `transition-property` only (never `transition: all`), 140–180ms `cubic-bezier(0.2, 0, 0, 1)`, respecting `prefers-reduced-motion`.

---

## 4. Information Architecture & Roles

### Student Workspace
- **Workspace:** Overview, Schedule, Grades, Attendance, Tasks & Deadlines
- **Performance:** Academic Risk, Analytics & Insights, Goals
- **Study Tools:** What-if Planner, Focus Timer, Progress Reports
- **Account:** Notifications, Profile & Settings, Help & Support
- **Mobile Navigation:** 4 primary tabs (`Overview`, `Schedule`, `Grades`, `Tasks`) + accessible `More` drawer.

### Teacher Workspace
- **Teaching:** Class Overview, Students, Students at Risk, Academic Analytics (plus Student Detail drill-down)
- **Account:** Help & Support

---

## 5. Frontend Module Layout

```text
frontend/src/
  main.jsx               # Entry point (15 lines)
  app/                   # App router shell + single-source navigation metadata
  layouts/               # AppShell (collapsible sidebar, slim utility topbar, mobile nav)
  components/            # Shared UI primitives (KPI bands, Campus hero, Modal, Tabs, Icons)
  features/              # Feature-oriented pages: auth, student, monitoring, teacher, support
  hooks/                 # Theme persistence + SDU/Moodle workspace state
  services/              # Fetch API wrapper
  styles/                # tokens.css, base.css, components.css, features.css
  utils/                 # Formatting + SDU academic rules/calculations
```

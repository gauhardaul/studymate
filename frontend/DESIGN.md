# StudyMate — Design System & UX Architecture (V3)

> Design StudyMate as an **SDU Architectural Editorial Workspace**: grounded in the real SDU University campus photograph (`frontend/public/sdu-campus.jpg`), built with open typography-led layouts, unified metric bands, crisp academic ledgers, and calm progressive disclosure. Every screen serves **one primary user goal**.

---

## 1. SDU Visual Identity

- **Campus Photography Anchor:** `frontend/public/sdu-campus.jpg` (`--sdu-campus-photo`) is preserved naturally with aspect-safe `cover` framing (never stretched or replaced by decorative gradients):
  - **Authentication (`LoginPage`):** Full-bleed sunlit campus backdrop in light mode and calm twilight campus in dark mode, with a smooth left-side readability mist keeping the SDU University entrance clearly framed beside a frosted glass auth card, and a dedicated panoramic campus header on mobile.
  - **SDU Onboarding (`SduOnboardingScreen`):** Dedicated full-screen gate with one crisp campus photograph banner inside the centered sheet over a calm SDU-tinted architectural backdrop (never double-layering the same photo).
  - **Student Overview & Teacher Class Overview:** Architectural campus welcome hero banner framing the sunlit SDU entrance and crest on the right (and in a dedicated top photo band on mobile for both light and dark themes) while integrating personalized greeting, date eyebrow, and frosted context controls.
- **Color Palette (Derived from the SDU Campus):**
  - **Light Surfaces:** Neutral architectural limestone canvas `--bg: #F6F7F5`, crisp paper `--surface: #FFFFFF`, quiet rail tint `--surface-panel: #F9FAF8`, cohesive segmented/hover fill `--surface-2: #EEF0EE`, hairline rules `--border: #E2E5E2`.
  - **Dark Surfaces:** Calm evening slate-navy `--bg: #0C111A`, elevated `--surface: #121925`, rail `--surface-panel: #0F1621`, borders `--border: #202B3D`.
  - **Brand Accent:** SDU University Cobalt `--accent: #1B4D8E` (light) / `#4E8DF5` (dark), complemented sparingly by SDU crest bronze-gold `--sdu-gold: #C9923E` for architectural eyebrow/crest markers only.
  - **Semantic Status (meaning only):** Forest emerald `#16794B` (good), warm amber `#B35C0A` (caution), crimson `#C5283D` (risk / FX / overdue).

---

## 2. Composition Philosophy (Anti Card-Soup)

Cards exist only when they serve a clear functional boundary (e.g., an editorial ledger sheet, an interactive calculator, or a dialog). Avoid wrapping every metric, heading, and list inside disconnected boxes:

1. **Unified Horizontal Metric Bands (`<KpiBand>`):** Every primary summary row (Overview, Grades, Attendance, Insights, Goals, Reports, Teacher Overview/At-Risk/Analytics) uses the single hairline-divided `<KpiBand>` component. Lead accents use an **inset vertical indicator** (`top: 14px; bottom: 14px`) so `border-radius` never clips accent bars into curved corner artifacts.
2. **Aligned Section Headers (`.section-head`):** Side-by-side columns share matching top heading baselines above their respective `.sheet` or `.rail-panel` containers.
3. **Architectural Ledger Sheets (`.sheet`):** Structured tables (Grades, Attendance with confirmed and unmarked hours alongside the FX allowance, Insights subject standing, Teacher roster) and open hairline-separated timetables (Schedule Day & dynamic 5/6/7-day Week boards) live inside a single crisp hairline-bordered sheet without nested boxes.
4. **Quiet Contextual Rails (`.rail-panel`):** Secondary panels wrap tightly around their content (`align-self: start`) or stretch symmetrically where paired in equal two-column views.
5. **Consistent Column Alignment & Reading Widths:** The sticky topbar (`54px`) and main content use the full width beside the sidebar, with shared 20–32px desktop gutters and 16px mobile gutters. Focused reading/inbox pages use `.page-medium` (`940px`) or `.page-narrow` (`780px`); Focus Timer uses `.focus-layout` (`580px`).
6. **Unified Controls & Shell Behavior:** Native `<select>` elements use custom stroke chevrons matching `SemesterPicker` and export menus; `AppShell` restores scroll position to top on navigation and locks body scroll whenever mobile drawers or modals are open.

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
- **Study Tools:** What-if Planner, Focus Timer (persisted across navigation), Progress Reports
- **Account:** Notifications, Profile & Settings (Profile, Connected Accounts, Security, Appearance), Help & Support
- **Mobile Navigation:** 4 primary tabs (`Overview`, `Schedule`, `Grades`, `Tasks`) + accessible `More` drawer (max 5 items).

### Teacher Workspace
- **Teaching:** Class Overview, Students, Students at Risk, Academic Analytics (plus Student Detail drill-down with unified rule + AI risk signals, Interventions, and Tutoring requests)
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

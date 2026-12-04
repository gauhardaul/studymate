import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icons } from './Icons.jsx'

export function Brand({ subtitle }) {
  return (
    <div className="brand">
      <div className="brand-mark" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
          <path d="M12 2.5L14.2 6.4L12 8.5L9.8 6.4L12 2.5Z" fill="var(--sdu-gold)" />
          <path d="M7.5 11.2C7.5 9.7 9.1 8.8 11.8 8.8C13.9 8.8 15.5 9.5 16.4 10.6L14.7 12.1C14.1 11.4 13.1 10.9 11.8 10.9C10.5 10.9 9.8 11.3 9.8 11.9C9.8 12.6 10.6 12.9 12.5 13.3C15.1 13.8 16.8 14.8 16.8 17C16.8 19.3 14.8 20.8 11.9 20.8C9.4 20.8 7.5 19.8 6.6 18.4L8.4 16.9C9.1 17.9 10.3 18.6 11.9 18.6C13.5 18.6 14.4 18 14.4 17.2C14.4 16.4 13.6 16 11.6 15.6C9.1 15 7.5 13.9 7.5 11.2Z" fill="currentColor" />
        </svg>
      </div>
      <div className="brand-text">
        <b>StudyMate</b>
        {subtitle && <span>{subtitle}</span>}
      </div>
    </div>
  )
}

export function Status({ tone = 'neutral', children }) {
  return (
    <span className={`status status-${tone}`}>
      <span className="status-dot" aria-hidden="true" />
      {children}
    </span>
  )
}

export function Pill({ tone = 'neutral', children }) {
  return <span className={`pill pill-${tone}`}>{children}</span>
}

export function AcademicPageHeader({ title, subtitle, children }) {
  return (
    <header className="page-header academic-header">
      <div className="page-header-copy">
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {children && <div className="academic-actions no-print">{children}</div>}
    </header>
  )
}

export function KpiBand({ children, weighted = false, compact = false, columns = 3, label }) {
  const cls = [
    'kpi-band',
    weighted && 'kpi-band-weighted',
    compact && 'kpi-band-compact',
    columns === 2 && 'kpi-band-2',
  ].filter(Boolean).join(' ')
  return <section className={cls} aria-label={label}>{children}</section>
}

export function KpiCell({ label, value, unit, foot, lead = false, tone, valueClassName = '' }) {
  const cls = [
    'kpi-cell',
    lead && 'kpi-cell-lead',
    lead && tone && `kpi-tone-${tone}`,
  ].filter(Boolean).join(' ')
  return (
    <div className={cls}>
      <span className="kpi-label">{label}</span>
      <div className={`kpi-value ${valueClassName}`.trim()}>
        {value ?? '—'}
        {unit && <span className="kpi-unit">{unit}</span>}
      </div>
      {foot && <div className="kpi-foot">{foot}</div>}
    </div>
  )
}

export function Metric({ label, value, unit, foot, lead = false, tone, valueClassName = '' }) {
  return (
    <KpiCell
      label={label}
      value={value}
      unit={unit}
      foot={foot}
      lead={lead}
      tone={tone}
      valueClassName={valueClassName}
    />
  )
}

export function ProgressBar({ pct, tone = 'accent', label }) {
  const clamped = Math.max(0, Math.min(100, Number(pct) || 0))
  return (
    <div
      className="progress"
      role={label ? 'progressbar' : undefined}
      aria-label={label}
      aria-valuemin={label ? 0 : undefined}
      aria-valuemax={label ? 100 : undefined}
      aria-valuenow={label ? Math.round(clamped) : undefined}
    >
      <div className={`progress-fill fill-${tone}`} style={{ width: `${clamped}%` }} />
    </div>
  )
}

export function Segmented({ options, value, onChange, label }) {
  return (
    <div className="segmented" role="tablist" aria-label={label}>
      {options.map(o => (
        <button
          key={o.id}
          type="button"
          role="tab"
          aria-selected={value === o.id}
          className={`segmented-item ${value === o.id ? 'active' : ''}`}
          onClick={() => onChange(o.id)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Tabs({ options, value, onChange, label }) {
  return (
    <div className="tab-bar" role="tablist" aria-label={label}>
      {options.map(o => (
        <button
          key={o.id}
          type="button"
          role="tab"
          aria-selected={value === o.id}
          className={`tab-btn ${value === o.id ? 'active' : ''}`}
          onClick={() => onChange(o.id)}
        >
          {o.label}
          {o.badge != null && o.badge > 0 && <span className="count-pill">{o.badge}</span>}
        </button>
      ))}
    </div>
  )
}

export function EmptyState({ icon, title, text, action }) {
  return (
    <div className="empty">
      {icon && <div className="empty-icon">{icon}</div>}
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </div>
  )
}

// StudyMate logo: the sidebar brand mark (navy tile, SDU gold diamond, white S), drawn whole
// so it can spin; the splash in index.html uses the same artwork
export function LogoMark({ size = 64 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect x="0.5" y="0.5" width="31" height="31" rx="7.5" fill="#132B52" stroke="#3A4C74" strokeWidth="1.2"/>
      <g transform="translate(6 6) scale(0.8333)"><path d="M12 2.5L14.2 6.4L12 8.5L9.8 6.4L12 2.5Z" fill="#C9923E"/><path d="M7.5 11.2C7.5 9.7 9.1 8.8 11.8 8.8C13.9 8.8 15.5 9.5 16.4 10.6L14.7 12.1C14.1 11.4 13.1 10.9 11.8 10.9C10.5 10.9 9.8 11.3 9.8 11.9C9.8 12.6 10.6 12.9 12.5 13.3C15.1 13.8 16.8 14.8 16.8 17C16.8 19.3 14.8 20.8 11.9 20.8C9.4 20.8 7.5 19.8 6.6 18.4L8.4 16.9C9.1 17.9 10.3 18.6 11.9 18.6C13.5 18.6 14.4 18 14.4 17.2C14.4 16.4 13.6 16 11.6 15.6C9.1 15 7.5 13.9 7.5 11.2Z" fill="#FFFFFF"/></g>
    </svg>
  )
}

// The logo turning around its vertical axis while something loads (like a coin flip)
export function LogoLoader({ size = 64, label, className = '' }) {
  return (
    <div className={`logo-loader ${className}`} role="status" aria-live="polite">
      <div className="logo-coin" style={{ width: size, height: size }}>
        <div className="logo-coin-face"><LogoMark size={size} /></div>
        <div className="logo-coin-face logo-coin-back"><LogoMark size={size} /></div>
      </div>
      {label && <span>{label}</span>}
    </div>
  )
}

export function PageLoader({ label }) {
  return (
    <div className="page-loader page-fade">
      <LogoLoader size={40} label={label} />
    </div>
  )
}

export function SkeletonDashboard() {
  return (
    <div className="page">
      <div className="skeleton" style={{ height: 210, borderRadius: 'var(--radius-xl)' }} />
      <section className="kpi-band kpi-band-weighted">
        {[0, 1, 2].map(i => (
          <div key={i} className="kpi-cell">
            <div className="skeleton" style={{ width: 84, height: 12 }} />
            <div className="skeleton" style={{ width: 112, height: 30, marginTop: 8 }} />
            <div className="skeleton" style={{ width: 96, height: 12, marginTop: 10 }} />
          </div>
        ))}
      </section>
      <section className="split-wide">
        <div className="section-open">
          <div className="skeleton" style={{ width: 160, height: 16 }} />
          <div className="skeleton" style={{ width: '100%', height: 74, marginTop: 14 }} />
          <div className="skeleton" style={{ width: '85%', height: 18, marginTop: 18 }} />
        </div>
        <div className="rail-panel">
          <div className="skeleton" style={{ width: 120, height: 15 }} />
          <div className="skeleton" style={{ width: '90%', height: 42, marginTop: 14 }} />
        </div>
      </section>
    </div>
  )
}

export function ThemeToggle({ theme, toggleTheme }) {
  return (
    <button
      type="button"
      className="theme-toggle-btn"
      onClick={toggleTheme}
      title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      {theme === 'dark' ? <Icons.Sun size={18} /> : <Icons.Moon size={18} />}
    </button>
  )
}

export function SemesterPicker({ value, options, onChange, align = 'left' }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const close = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    const esc = e => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', esc)
    }
  }, [open])

  const current = options.find(o => String(o.value) === String(value)) || options[0]
  return (
    <div className="popover-wrap" ref={ref}>
      <button
        type="button"
        className="picker-btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen(v => !v)}
      >
        <Icons.Calendar size={15} />
        <span>{current?.label}</span>
        <Icons.ChevronDown size={14} />
      </button>
      {open && (
        <ul className={`popover picker-menu picker-${align}`} role="listbox">
          {options.map(o => {
            const active = String(o.value) === String(value)
            return (
              <li key={o.value}>
                <button
                  type="button"
                  role="option"
                  aria-selected={active}
                  className={`menu-item ${active ? 'menu-item-active' : ''}`}
                  onClick={() => { onChange(o.value); setOpen(false) }}
                >
                  <span>{o.label}</span>
                  {o.hint && <small>{o.hint}</small>}
                  {active && <Icons.Check size={14} />}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

export function CustomChartTooltip({ active, payload, label, prefix = 'GPA ' }) {
  if (!active || !payload?.length) return null
  return (
    <div className="chart-tip">
      <b>{label}</b>
      {payload.map((p, i) => (
        <span key={i}>{prefix}{p.value}</span>
      ))}
    </div>
  )
}

/* Portal-rendered accessible dialog so fixed overlays are never clipped by ancestor stacking contexts. */
export function Modal({ title, subtitle, onClose, size = 'md', busy = false, children, footer }) {
  useEffect(() => {
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = e => {
      if (e.key === 'Escape' && !busy) onClose?.()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      document.removeEventListener('keydown', onKey)
    }
  }, [onClose, busy])

  const content = (
    <div
      className="modal-overlay"
      onClick={e => { if (e.target === e.currentTarget && !busy) onClose?.() }}
    >
      <div
        className={`modal ${size === 'lg' ? 'modal-lg' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="modal-head">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            disabled={busy}
            aria-label="Close dialog"
          >
            <Icons.Close size={18} />
          </button>
        </div>
        {children}
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  )

  return typeof document !== 'undefined' ? createPortal(content, document.body) : content
}

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, errorInfo) {
    console.error('StudyMate ErrorBoundary caught unhandled error:', error, errorInfo)
  }

  handleReload = () => window.location.reload()
  handleReset = () => this.setState({ hasError: false, error: null })

  render() {
    if (this.state.hasError) {
      return (
        <div className="sdu-callback-container">
          <div className="sdu-callback-card">
            <div className="onboard-icon tint-danger">
              <Icons.AlertTriangle size={24} />
            </div>
            <h2>Something went wrong</h2>
            <p>StudyMate encountered an unexpected display error. Your academic data is safe on the server.</p>
            <div className="quick-actions-row" style={{ justifyContent: 'center' }}>
              <button type="button" onClick={this.handleReset} className="btn-ghost">Try Again</button>
              <button type="button" onClick={this.handleReload} className="btn-primary">Reload Portal</button>
            </div>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

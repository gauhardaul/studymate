import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icons } from './Icons.jsx'

export function Brand({ subtitle }) {
  return (
    <div className="brand">
      <div className="brand-mark" aria-hidden="true">S</div>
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

export function Metric({ label, value, unit, foot, valueClassName = '' }) {
  return (
    <article className="card metric">
      <span className="metric-label">{label}</span>
      <div className={`metric-value ${valueClassName}`.trim()}>
        {value ?? '—'}
        {unit && <span className="metric-unit">{unit}</span>}
      </div>
      {foot && <div className="metric-foot">{foot}</div>}
    </article>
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

export function PageLoader({ label }) {
  return (
    <div className="page-loader page-fade" role="status" aria-live="polite">
      <div className="spinner" />
      <span>{label}</span>
    </div>
  )
}

export function SkeletonDashboard() {
  return (
    <div className="page">
      <section className="metric-grid">
        {[0, 1, 2].map(i => (
          <div key={i} className="card metric">
            <div className="skeleton" style={{ width: 80, height: 12 }} />
            <div className="skeleton" style={{ width: 112, height: 32, marginTop: 14 }} />
            <div className="skeleton" style={{ width: 96, height: 12, marginTop: 16 }} />
          </div>
        ))}
      </section>
      <section className="split-even">
        {[0, 1].map(i => (
          <div key={i} className="card">
            <div className="skeleton" style={{ width: 120, height: 14 }} />
            <div className="skeleton" style={{ width: '75%', height: 22, marginTop: 20 }} />
            <div className="skeleton" style={{ width: '55%', height: 12, marginTop: 12 }} />
          </div>
        ))}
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
    const onKey = e => {
      if (e.key === 'Escape' && !busy) onClose?.()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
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

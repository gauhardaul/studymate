import React, { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icons } from '../components/ui/Icons.jsx'
import { Brand } from '../components/ui/Primitives.jsx'

export function AppShell({
  roleLabel,
  navGroups,
  mobilePrimaryIds,
  activeTab,
  onSelectTab,
  badges = {},
  title,
  subtitle,
  crumbLabel,
  hidePageHeader = false,
  topbarActions,
  sidebarFooter,
  mobileDrawerFooter,
  toast,
  children,
}) {
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem('sm_sidebar_collapsed') === '1' } catch { return false }
  })
  const [moreOpen, setMoreOpen] = useState(false)

  useEffect(() => {
    try { localStorage.setItem('sm_sidebar_collapsed', collapsed ? '1' : '0') } catch {}
  }, [collapsed])

  useEffect(() => {
    setMoreOpen(false)
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [activeTab])

  useEffect(() => {
    if (!moreOpen) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = e => { if (e.key === 'Escape') setMoreOpen(false) }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      document.removeEventListener('keydown', onKey)
    }
  }, [moreOpen])

  const allItems = navGroups.flatMap(g => g.items)
  const primaryItems = mobilePrimaryIds
    .map(id => allItems.find(i => i.id === id))
    .filter(Boolean)
    .slice(0, 4)

  const primarySet = new Set(primaryItems.map(i => i.id))
  const moreIsActive = !primarySet.has(activeTab)
  const secondaryUnread = Object.entries(badges)
    .filter(([id, count]) => !primarySet.has(id) && count > 0)
    .reduce((sum, [, count]) => sum + count, 0)

  const selectAndClose = id => {
    onSelectTab(id)
    setMoreOpen(false)
  }

  return (
    <div className={`shell ${collapsed ? 'sidebar-collapsed' : ''}`}>
      <a href="#main-content" className="skip-link">Skip to main content</a>

      <aside className="sidebar" aria-label="Workspace navigation">
        <div className="sidebar-top">
          <Brand subtitle={roleLabel} />
          <button
            type="button"
            className="icon-btn icon-btn-sm"
            onClick={() => setCollapsed(v => !v)}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
          >
            <Icons.PanelLeft size={16} />
          </button>
        </div>

        <nav className="sidebar-scroll" aria-label="Main">
          {navGroups.map(group => (
            <div key={group.id} className="side-section">
              <span className="side-label">{group.label}</span>
              {group.items.map(({ id, label, icon: Icon }) => {
                const isActive = activeTab === id
                const count = badges[id]
                return (
                  <button
                    key={id}
                    type="button"
                    className={`side-link ${isActive ? 'active' : ''}`}
                    aria-current={isActive ? 'page' : undefined}
                    title={collapsed ? label : undefined}
                    aria-label={collapsed ? label : undefined}
                    onClick={() => onSelectTab(id)}
                  >
                    <Icon size={17} />
                    <span className="side-link-text">{label}</span>
                    {count > 0 && <span className="side-badge">{count}</span>}
                  </button>
                )
              })}
            </div>
          ))}
        </nav>

        {sidebarFooter && <div className="side-foot">{sidebarFooter(collapsed)}</div>}
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="topbar-inner">
            <div className="topbar-crumb">
              <div className="topbar-crumb-brand">
                <Brand subtitle={roleLabel} />
              </div>
              <span className="topbar-crumb-root">{roleLabel}</span>
              <span className="topbar-crumb-sep" aria-hidden="true">/</span>
              <span className="topbar-crumb-current">{crumbLabel || title}</span>
            </div>
            <div className="topbar-actions">{topbarActions}</div>
          </div>
        </header>

        <main id="main-content" className="content" tabIndex={-1}>
          <div className="content-inner">
            {!hidePageHeader && (
              <header className="page-header">
                <div className="page-header-copy">
                  <h1>{title}</h1>
                  {subtitle && <p>{subtitle}</p>}
                </div>
              </header>
            )}
            {children}
          </div>
        </main>
      </div>

      {/* Mobile Navigation: strictly max 5 destinations (4 primary + More drawer) */}
      <nav className="bottom-nav" aria-label="Mobile navigation">
        {primaryItems.map(({ id, shortLabel, label, icon: Icon }) => {
          const isActive = activeTab === id
          return (
            <button
              key={id}
              type="button"
              className={`bottom-link ${isActive ? 'active' : ''}`}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => selectAndClose(id)}
            >
              <Icon size={20} />
              <span>{shortLabel || label}</span>
            </button>
          )
        })}
        <button
          type="button"
          className={`bottom-link ${moreOpen || moreIsActive ? 'active' : ''}`}
          aria-expanded={moreOpen}
          aria-haspopup="dialog"
          onClick={() => setMoreOpen(true)}
        >
          <Icons.MoreHorizontal size={20} />
          <span>More</span>
          {secondaryUnread > 0 && <span className="badge-count">{secondaryUnread}</span>}
        </button>
      </nav>

      {moreOpen && createPortal(
        <div className="drawer-overlay" onClick={e => e.target === e.currentTarget && setMoreOpen(false)}>
          <div className="more-drawer" role="dialog" aria-modal="true" aria-label="All navigation destinations">
            <div className="more-drawer-head">
              <h2>Menu</h2>
              <button type="button" className="icon-btn" onClick={() => setMoreOpen(false)} aria-label="Close menu">
                <Icons.Close size={18} />
              </button>
            </div>
            <div className="more-drawer-body">
              {navGroups.map(group => {
                const items = group.items.filter(i => !primarySet.has(i.id))
                if (!items.length) return null
                return (
                  <div key={group.id}>
                    <div className="more-group-title">{group.label}</div>
                    <div className="more-grid">
                      {items.map(({ id, label, icon: Icon }) => (
                        <button
                          key={id}
                          type="button"
                          className={`more-item ${activeTab === id ? 'active' : ''}`}
                          onClick={() => selectAndClose(id)}
                        >
                          <Icon size={17} />
                          <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {label}
                          </span>
                          {badges[id] > 0 && <span className="side-badge">{badges[id]}</span>}
                        </button>
                      ))}
                    </div>
                  </div>
                )
              })}
              {mobileDrawerFooter && <div>{mobileDrawerFooter(() => setMoreOpen(false))}</div>}
            </div>
          </div>
        </div>,
        document.body
      )}

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <Icons.CheckCircle size={16} />
          <span>{toast}</span>
        </div>
      )}
    </div>
  )
}

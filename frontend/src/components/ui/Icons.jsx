import React from 'react'

const svgProps = (size, color, strokeWidth, className) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: color,
  strokeWidth,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  className,
  'aria-hidden': 'true',
  style: { display: 'inline-block', verticalAlign: 'middle', flexShrink: 0 },
})

export const Icons = {
  Chart: ({ size = 18, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <line x1="18" y1="20" x2="18" y2="10" />
      <line x1="12" y1="20" x2="12" y2="4" />
      <line x1="6" y1="20" x2="6" y2="14" />
    </svg>
  ),
  Calendar: ({ size = 18, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  ),
  Sliders: ({ size = 18, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <line x1="4" y1="21" x2="4" y2="14" /><line x1="4" y1="10" x2="4" y2="3" />
      <line x1="12" y1="21" x2="12" y2="12" /><line x1="12" y1="8" x2="12" y2="3" />
      <line x1="20" y1="21" x2="20" y2="16" /><line x1="20" y1="12" x2="20" y2="3" />
      <line x1="1" y1="14" x2="7" y2="14" /><line x1="9" y1="8" x2="15" y2="8" /><line x1="17" y1="16" x2="23" y2="16" />
    </svg>
  ),
  Bell: ({ size = 18, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </svg>
  ),
  User: ({ size = 18, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  ),
  Users: ({ size = 18, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  ),
  GraduationCap: ({ size = 18, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
      <path d="M6 12v5c3 3 9 3 12 0v-5" />
    </svg>
  ),
  Eye: ({ size = 18, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  ),
  EyeOff: ({ size = 18, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  ),
  Mail: ({ size = 18, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
      <polyline points="22,6 12,13 2,6" />
    </svg>
  ),
  Lock: ({ size = 18, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  ),
  Check: ({ size = 18, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <polyline points="20 6 9 17 4 12" />
    </svg>
  ),
  CheckCircle: ({ size = 18, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
  ),
  AlertTriangle: ({ size = 18, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  ),
  Download: ({ size = 18, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  ),
  Search: ({ size = 18, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  ),
  Close: ({ size = 18, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  ),
  Target: ({ size = 18, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="2" />
    </svg>
  ),
  Book: ({ size = 18, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    </svg>
  ),
  Award: ({ size = 18, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <circle cx="12" cy="8" r="7" />
      <polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88" />
    </svg>
  ),
  SignOut: ({ size = 18, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  ),
  Edit: ({ size = 18, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
    </svg>
  ),
  Send: ({ size = 18, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <line x1="22" y1="2" x2="11" y2="13" />
      <polygon points="22 2 15 22 11 13 2 9 22 2" />
    </svg>
  ),
  ChevronDown: ({ size = 16, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <polyline points="6 9 12 15 18 9" />
    </svg>
  ),
  ChevronRight: ({ size = 16, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <polyline points="9 18 15 12 9 6" />
    </svg>
  ),
  ArrowLeft: ({ size = 16, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <line x1="19" y1="12" x2="5" y2="12" />
      <polyline points="12 19 5 12 12 5" />
    </svg>
  ),
  ArrowRight: ({ size = 16, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <line x1="5" y1="12" x2="19" y2="12" />
      <polyline points="12 5 19 12 12 19" />
    </svg>
  ),
  Refresh: ({ size = 18, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <polyline points="23 4 23 10 17 10" />
      <polyline points="1 20 1 14 7 14" />
      <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
    </svg>
  ),
  Sun: ({ size = 18, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <circle cx="12" cy="12" r="5" />
      <line x1="12" y1="1" x2="12" y2="3" /><line x1="12" y1="21" x2="12" y2="23" />
      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" /><line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
      <line x1="1" y1="12" x2="3" y2="12" /><line x1="21" y1="12" x2="23" y2="12" />
      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" /><line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
    </svg>
  ),
  Moon: ({ size = 18, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  ),
  Clock: ({ size = 18, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  ),
  TrendingUp: ({ size = 18, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
      <polyline points="17 6 23 6 23 12" />
    </svg>
  ),
  Home: ({ size = 18, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5" />
    </svg>
  ),
  Shield: ({ size = 18, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  ),
  ListTodo: ({ size = 18, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <rect x="3" y="5" width="6" height="6" rx="1" />
      <path d="m3 17 2 2 4-4" />
      <line x1="13" y1="6" x2="21" y2="6" />
      <line x1="13" y1="12" x2="21" y2="12" />
      <line x1="13" y1="18" x2="21" y2="18" />
    </svg>
  ),
  FileText: ({ size = 18, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="16" y1="13" x2="8" y2="13" />
      <line x1="16" y1="17" x2="8" y2="17" />
    </svg>
  ),
  Settings: ({ size = 18, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  ),
  MoreHorizontal: ({ size = 18, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <circle cx="12" cy="12" r="1.5" fill={color} />
      <circle cx="19" cy="12" r="1.5" fill={color} />
      <circle cx="5" cy="12" r="1.5" fill={color} />
    </svg>
  ),
  PanelLeft: ({ size = 18, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <line x1="9" y1="3" x2="9" y2="21" />
    </svg>
  ),
  HelpCircle: ({ size = 18, color = 'currentColor', strokeWidth = 2, className = '' }) => (
    <svg {...svgProps(size, color, strokeWidth, className)}>
      <circle cx="12" cy="12" r="10" />
      <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  ),
}

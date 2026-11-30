import React from 'react'
import { Icons } from '../../components/ui/Icons.jsx'

export function SduOnboardCard({ onConnect }) {
  return (
    <div className="page page-narrow page-fade">
      <article className="onboard-sheet">
        <div className="onboard-campus-banner" aria-hidden="true" />
        <div className="onboard">
          <div className="onboard-icon"><Icons.GraduationCap size={24} /></div>
          <h2>Connect your SDU account</h2>
          <p>Your schedule, grades, attendance, and academic risk insights will appear here automatically.</p>
          <button type="button" className="btn-primary btn-lg" onClick={onConnect}>
            Connect SDU Platform <Icons.ArrowRight size={16} />
          </button>
          <small>Secure sign-in through the official my.sdu.edu.kz portal.</small>
        </div>
      </article>
    </div>
  )
}

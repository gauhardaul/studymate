import React from 'react'
import { FocusTimerCard } from '../../StudyTools.jsx'
import { Icons } from '../../components/ui/Icons.jsx'

export function FocusPage({ onOpenTasks }) {
  return (
    <div className="page page-fade">
      <div className="focus-layout">
        <FocusTimerCard />
        {onOpenTasks && (
          <div style={{ marginTop: 14, display: 'flex', justifyContent: 'center' }}>
            <button type="button" className="link-btn" onClick={onOpenTasks}>
              <Icons.ListTodo size={15} /> Manage your study checklist & deadlines <Icons.ArrowRight size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

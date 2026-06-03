import React from 'react'

export default function Card({ title, value, note, children }) {
  return (
    <div className="card">
      <div className="card-head">
        <div className="card-title">{title}</div>
        {value !== undefined && value !== null ? <div className="card-value">{value}</div> : null}
      </div>
      {note && <div className="card-note">{note}</div>}
      {children}
    </div>
  )
}

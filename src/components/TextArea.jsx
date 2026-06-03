import React from 'react'

export default function TextArea({ label, ...props }) {
  return (
    <label className="field">
      {label ? <span className="field-label">{label}</span> : null}
      <textarea className="field-input field-textarea" {...props} />
    </label>
  )
}
import React from 'react'

export default function Button({ children, variant = 'primary', type = 'submit', ...props }) {
  return (
    <button type={type} className={`btn ${variant === 'primary' ? 'btn-primary' : 'btn-ghost'}`} {...props}>
      {children}
    </button>
  )
}
